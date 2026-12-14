<?php

namespace App\Services;

use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\Response;
use PhpOffice\PhpSpreadsheet\Cell\Coordinate;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Style\Alignment;
use PhpOffice\PhpSpreadsheet\Style\Fill;
use PhpOffice\PhpSpreadsheet\Style\NumberFormat;
use PhpOffice\PhpSpreadsheet\Worksheet\Worksheet;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;
use Symfony\Component\HttpFoundation\StreamedResponse;

class ReportExportService
{
    public function __construct(
        private readonly SettingsService $settings,
    ) {}

    /**
     * @param  array<string, mixed>  $report
     * @param  array<int, string>  $filtersSummary
     */
    public function exportFullReportPdf(array $report, array $filtersSummary): Response
    {
        $business = $this->businessHeaderData();
        $filename = 'reporte-barberia-jadhi-'.now()->format('Ymd-His').'.pdf';

        $pdf = Pdf::loadView('exports.report-pdf', [
            'business' => $business,
            'report' => $report,
            'filtersSummary' => $filtersSummary,
            'generatedAt' => now()->format('d/m/Y H:i'),
        ])->setPaper('letter', 'portrait');

        return $pdf->download($filename);
    }

    /**
     * @param  array<string, mixed>  $report
     * @param  array<int, string>  $filtersSummary
     */
    public function exportFullReportExcel(array $report, array $filtersSummary): StreamedResponse
    {
        $spreadsheet = new Spreadsheet;
        $business = $this->businessHeaderData();

        // Sheet 1: Resumen
        $sheet = $spreadsheet->getActiveSheet();
        $sheet->setTitle('Resumen');
        $sheet->fromArray([
            [$business['name'].' — Reporte Integral'],
            ['Periodo', $report['range']['label'] ?? ''],
            ['Filtros', implode(' | ', $filtersSummary) ?: 'Ninguno'],
            ['Generado', now()->format('d/m/Y H:i')],
            [],
            ['Indicador', 'Valor'],
            ['Ingresos totales', (float) $report['revenue_summary']['total']],
            ['Ingresos por servicios', (float) $report['revenue_summary']['services_revenue']],
            ['Ingresos por productos (mostrador)', (float) $report['revenue_summary']['products_revenue']],
            ['Ingresos por tienda web', (float) $report['revenue_summary']['orders_revenue']],
            ['Propinas acumuladas', (float) $report['tips_summary']['total_tips']],
            ['Descuentos aplicados', (float) $report['discounts_by_barber']['total_discounted']],
            ['Citas completadas', (int) $report['appointments_comparison']['completed']],
            ['Citas canceladas', (int) $report['appointments_comparison']['cancelled']],
            ['Citas no asistió', (int) $report['appointments_comparison']['no_show']],
            ['Clientes nuevos', (int) $report['clients_retention']['new_clients']],
            ['Clientes frecuentes', (int) $report['clients_retention']['returning_clients']],
        ]);
        $this->styleHeaderRow($sheet, 'A1:B1');
        $this->styleHeaderRow($sheet, 'A6:B6');
        $sheet->getStyle('B7:B12')->getNumberFormat()->setFormatCode(NumberFormat::FORMAT_CURRENCY_USD);
        $this->autoSizeColumns($sheet, ['A', 'B']);

        // Sheet 2: Barberos y Servicios
        $bsSheet = $spreadsheet->createSheet();
        $bsSheet->setTitle('Barberos y Servicios');
        $bsSheet->fromArray([['Barbero', 'Servicios', 'Ingresos', 'Propinas']]);
        $row = 2;
        foreach ($report['revenue_summary']['by_barber'] as $b) {
            $bsSheet->fromArray([[$b['name'], $b['services_count'], $b['revenue'], $b['tips_total']]], null, "A{$row}");
            $row++;
        }
        $bsSheet->getStyle("C2:D{$row}")->getNumberFormat()->setFormatCode(NumberFormat::FORMAT_CURRENCY_USD);
        $this->styleHeaderRow($bsSheet, 'A1:D1');

        $svcStart = $row + 2;
        $bsSheet->fromArray([['Servicio', 'Cantidad', 'Ingresos']], null, "A{$svcStart}");
        $this->styleHeaderRow($bsSheet, "A{$svcStart}:C{$svcStart}");
        $svcRow = $svcStart + 1;
        foreach ($report['revenue_summary']['by_service'] as $s) {
            $bsSheet->fromArray([[$s['name'], $s['count'], $s['revenue']]], null, "A{$svcRow}");
            $svcRow++;
        }
        $bsSheet->getStyle("C{$svcStart}:C{$svcRow}")->getNumberFormat()->setFormatCode(NumberFormat::FORMAT_CURRENCY_USD);
        $this->autoSizeColumns($bsSheet, ['A', 'B', 'C', 'D']);

        // Sheet 3: Propinas y Asistencia
        $paSheet = $spreadsheet->createSheet();
        $paSheet->setTitle('Propinas y Asistencia');
        $paSheet->fromArray([['Barbero', 'Presente', 'Retardos', 'Faltas', 'Aus. Justificadas', 'Puntualidad %']]);
        $this->styleHeaderRow($paSheet, 'A1:F1');
        $attRow = 2;
        foreach ($report['attendance_summary']['by_barber'] as $a) {
            $paSheet->fromArray([[
                $a['name'],
                $a['present'],
                $a['late'],
                $a['absent'],
                $a['excused_absence'],
                $a['punctuality_rate'] / 100,
            ]], null, "A{$attRow}");
            $attRow++;
        }
        $paSheet->getStyle("F2:F{$attRow}")->getNumberFormat()->setFormatCode(NumberFormat::FORMAT_PERCENTAGE_00);
        $this->autoSizeColumns($paSheet, ['A', 'B', 'C', 'D', 'E', 'F']);

        // Sheet 4: Inventario
        $invSheet = $spreadsheet->createSheet();
        $invSheet->setTitle('Inventario');
        $invSheet->fromArray([['Fecha/Hora', 'Producto', 'Tipo', 'Cantidad', 'Stock final', 'Usuario', 'Detalle']]);
        $this->styleHeaderRow($invSheet, 'A1:G1');
        $invRow = 2;
        foreach ($report['inventory_movements']['items'] as $m) {
            $invSheet->fromArray([[
                $m['date_time'],
                $m['product_name'],
                $m['type_label'],
                $m['quantity'],
                $m['stock_after'],
                $m['user_name'],
                $m['detail'],
            ]], null, "A{$invRow}");
            $invRow++;
        }
        $this->autoSizeColumns($invSheet, ['A', 'B', 'C', 'D', 'E', 'F', 'G']);

        // Sheet 5: Descuentos
        $discSheet = $spreadsheet->createSheet();
        $discSheet->setTitle('Descuentos');
        $discSheet->fromArray([['Fecha/Hora', 'Recibo', 'Barbero', 'Cliente', 'Concepto', 'Precio original', 'Descuento', 'Motivo', 'Promo/Cupón', 'Estado']]);
        $this->styleHeaderRow($discSheet, 'A1:J1');
        $dRow = 2;
        foreach ($report['discounts_by_barber']['items'] as $d) {
            $discSheet->fromArray([[
                $d['date_time'],
                $d['receipt_number'],
                $d['barber_name'],
                $d['client_name'],
                $d['item_summary'],
                $d['original_amount'],
                $d['discount_amount'],
                $d['reason'],
                $d['promotion_or_coupon'],
                $d['status_label'],
            ]], null, "A{$dRow}");
            $dRow++;
        }
        $discSheet->getStyle("F2:G{$dRow}")->getNumberFormat()->setFormatCode(NumberFormat::FORMAT_CURRENCY_USD);
        $this->autoSizeColumns($discSheet, ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J']);

        $spreadsheet->setActiveSheetIndex(0);

        return $this->streamSpreadsheet($spreadsheet, 'reporte-barberia-jadhi-'.now()->format('Ymd-His').'.xlsx');
    }

    /**
     * @param  array<int, string>  $filtersSummary
     * @param  array<int, string>  $columns
     * @param  array<int, array<int, scalar|null>>  $rows
     * @param  array<string, string>  $totals
     */
    public function exportTablePdf(string $title, string $filename, array $filtersSummary, array $columns, array $rows, array $totals = []): Response
    {
        $pdf = Pdf::loadView('exports.table-pdf', [
            'business' => $this->businessHeaderData(),
            'title' => $title,
            'filtersSummary' => $filtersSummary,
            'columns' => $columns,
            'rows' => $rows,
            'totals' => $totals,
            'generatedAt' => now()->format('d/m/Y H:i'),
        ])->setPaper('letter', count($columns) > 6 ? 'landscape' : 'portrait');

        return $pdf->download($filename);
    }

    /**
     * @param  array<int, string>  $columns
     * @param  array<int, array<int, scalar|null>>  $rows
     * @param  array<int, int>  $currencyColIndexes  Zero-based column indexes formatted as currency
     */
    public function exportTableExcel(string $title, string $filename, array $columns, array $rows, array $currencyColIndexes = []): StreamedResponse
    {
        $spreadsheet = new Spreadsheet;
        $sheet = $spreadsheet->getActiveSheet();
        $sheet->setTitle(mb_substr($title, 0, 31));

        $sheet->fromArray([$columns], null, 'A1');
        $lastColLetter = $this->colLetter(count($columns) - 1);
        $this->styleHeaderRow($sheet, "A1:{$lastColLetter}1");

        $rowNum = 2;
        foreach ($rows as $row) {
            $sheet->fromArray([$row], null, "A{$rowNum}");
            $rowNum++;
        }

        $maxRow = max(2, $rowNum - 1);
        foreach ($currencyColIndexes as $idx) {
            $letter = $this->colLetter($idx);
            $sheet->getStyle("{$letter}2:{$letter}{$maxRow}")
                ->getNumberFormat()
                ->setFormatCode(NumberFormat::FORMAT_CURRENCY_USD);
        }

        $letters = [];
        for ($i = 0; $i < count($columns); $i++) {
            $letters[] = $this->colLetter($i);
        }
        $this->autoSizeColumns($sheet, $letters);

        return $this->streamSpreadsheet($spreadsheet, $filename);
    }

    /**
     * @return array{name: string, address: string, phone: string, logo_data_uri: string|null}
     */
    private function businessHeaderData(): array
    {
        $logoPath = (string) $this->settings->get('business.logo_path', '');
        $logoDataUri = null;

        if ($logoPath !== '') {
            $candidate = public_path(ltrim($logoPath, '/'));
            if (! is_file($candidate) && str_starts_with($logoPath, '/storage/')) {
                $candidate = storage_path('app/public/'.substr($logoPath, 9));
            }
            if (is_file($candidate)) {
                $mime = mime_content_type($candidate) ?: 'image/png';
                $raw = file_get_contents($candidate);
                if ($raw !== false) {
                    $logoDataUri = 'data:'.$mime.';base64,'.base64_encode($raw);
                }
            }
        }

        return [
            'name' => (string) $this->settings->get('business.name', 'Barbería Jadhi'),
            'address' => (string) $this->settings->get('business.address', 'Cd. Pemex, Calle del Cendi'),
            'phone' => (string) $this->settings->get('business.phone', '9361033091'),
            'logo_data_uri' => $logoDataUri,
        ];
    }

    private function streamSpreadsheet(Spreadsheet $spreadsheet, string $filename): StreamedResponse
    {
        return response()->streamDownload(function () use ($spreadsheet): void {
            $writer = new Xlsx($spreadsheet);
            $writer->save('php://output');
        }, $filename, [
            'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        ]);
    }

    private function styleHeaderRow(Worksheet $sheet, string $range): void
    {
        $sheet->getStyle($range)->applyFromArray([
            'font' => ['bold' => true, 'color' => ['rgb' => '0E1013']],
            'fill' => ['fillType' => Fill::FILL_SOLID, 'startColor' => ['rgb' => 'F59E0B']],
            'alignment' => ['vertical' => Alignment::VERTICAL_CENTER],
        ]);
    }

    /**
     * @param  array<int, string>  $letters
     */
    private function autoSizeColumns(Worksheet $sheet, array $letters): void
    {
        foreach ($letters as $letter) {
            $sheet->getColumnDimension($letter)->setAutoSize(true);
        }
    }

    private function colLetter(int $index): string
    {
        return Coordinate::stringFromColumnIndex($index + 1);
    }
}
