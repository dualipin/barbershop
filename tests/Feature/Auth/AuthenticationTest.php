<?php

use App\Models\User;

test('login screen can be rendered', function () {
    $response = $this->get(route('login'));

    $response->assertOk();
});

test('staff users can authenticate using the unified staff login endpoint', function () {
    $user = User::factory()->barber()->create();

    $response = $this->post(route('login.staff'), [
        'identifier' => $user->email,
        'password' => 'password',
    ]);

    $this->assertAuthenticated();
    $response->assertRedirect(route('barber.dashboard'));
});

test('staff users can not authenticate with invalid password', function () {
    $user = User::factory()->barber()->create();

    $this->post(route('login.staff'), [
        'identifier' => $user->email,
        'password' => 'wrong-password',
    ]);

    $this->assertGuest();
});

test('users can logout', function () {
    $user = User::factory()->create();

    $response = $this->actingAs($user)->post(route('logout'));

    $response->assertRedirect(route('login'));

    $this->assertGuest();
});

test('staff login is rate limited', function () {
    $user = User::factory()->barber()->create();

    for ($i = 0; $i < 5; $i++) {
        $this->post(route('login.staff'), [
            'identifier' => $user->email,
            'password' => 'wrong-password',
        ]);
    }

    $response = $this->post(route('login.staff'), [
        'identifier' => $user->email,
        'password' => 'wrong-password',
    ]);

    $response->assertTooManyRequests();
});
