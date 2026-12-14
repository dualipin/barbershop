export type UserRole = 'admin' | 'barber' | 'client';

export type User = {
    id: number;
    name: string | null;
    username: string | null;
    email: string | null;
    phone: string | null;
    role: UserRole;
    avatar_path: string | null;
    must_change_password: boolean;
    profile_completed_at: string | null;
    can_operate_cash_register: boolean;
    availability_status: string | null;
};

export type BusinessInfo = {
    name: string;
    phone: string;
    address: string;
    hours_summary: string;
    logo_path: string;
};

export type FlashMessages = {
    success?: string | null;
    error?: string | null;
    status?: string | null;
};

export type SharedPageProps = {
    name: string;
    auth: {
        user: User | null;
    };
    business: BusinessInfo;
    flash: FlashMessages;
    unreadNotificationsCount: number;
    sidebarOpen: boolean;
};

export type Auth = {
    user: User;
};

export type Passkey = {
    id: number;
    name: string;
    authenticator: string | null;
    created_at_diff: string;
    last_used_at_diff: string | null;
};

export type TwoFactorSetupData = {
    svg: string;
    url: string;
};

export type TwoFactorSecretKey = {
    secretKey: string;
};
