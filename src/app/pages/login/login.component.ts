import { Component } from '@angular/core';
import { FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-login',
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.scss']
})
export class LoginComponent {
  loginForm: FormGroup;
  loading = false;
  error = '';
  showPassword = false;

  constructor(
    private fb: FormBuilder,
    private authService: AuthService,
    private router: Router
  ) {
    this.loginForm = this.fb.group({
      email: ['', [Validators.required, Validators.email]],
      password: ['', [Validators.required, Validators.minLength(4)]]
    });

    // Redirect already logged-in users
    if (this.authService.isLoggedIn()) {
      const role = this.authService.currentUser?.role?.toLowerCase();
      this.redirectByRole(role);
    }
  }

  onSubmit(): void {
    if (this.loginForm.invalid) return;
    this.loading = true;
    this.error = '';

    const { email, password } = this.loginForm.value;

    this.authService.login(email, password).subscribe({
      next: (res: any) => {
        const role = this.authService.currentUser?.role?.toLowerCase();
        this.redirectByRole(role);
      },
      error: (err) => {
        this.error = err?.error?.message || 'Invalid email or password';
        this.loading = false;
      }
    });
  }

  private redirectByRole(role: string | undefined): void {
    if (!role) {
      this.router.navigate(['/login']);
      return;
    }

    switch (role) {
      case 'technician':
        this.router.navigate(['/tasks']);
        break;
      case 'responsable':
      case 'admin':
        this.router.navigate(['/dashboard']);
        break;
      default:
        this.router.navigate(['/dashboard']);
        break;
    }
  }

  fillDemo(role: string): void {
    const creds: any = {
      admin: { email: 'admin@gmao.com', password: 'Admin@123' },
      responsable: { email: 'responsable@gmao.com', password: 'Resp@123' },
      technician: { email: 'tech1@gmao.com', password: 'Tech@123' }
    };
    this.loginForm.patchValue(creds[role]);
  }
}