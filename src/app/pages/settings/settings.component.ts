import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators, AbstractControl } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import { UserService } from '../../core/services/user.service';

@Component({
  selector: 'app-settings',
  templateUrl: './settings.component.html',
  styleUrls: ['./settings.component.scss']
})
export class SettingsComponent implements OnInit {
  profileForm!: FormGroup;
  passwordForm!: FormGroup;
  twoFACodeForm!: FormGroup;
  saving = false;
  success = '';
  error = '';
  activeTab = 'profile';
  showCurrentPass = false;
  showNewPass = false;

  // 2FA state
  twoFASecret = '';
  twoFAQrUri = '';
  twoFAEnabled = false;
  twoFAStep: 'idle' | 'setup' | 'verify' | 'disable' = 'idle';

  constructor(
    private fb: FormBuilder,
    public authService: AuthService,
    private userService: UserService
  ) {}

  ngOnInit(): void {
    const user = this.authService.currentUser;

    this.profileForm = this.fb.group({
      name: [user?.name || '', this.isAdmin || this.isResponsable ? Validators.required : []],
      address: [''],
      idNumber: [''],
      profilePicture: [user?.profilePicture || ''],
      email: [{ value: user?.email || '', disabled: true }]   // always read-only
    });

    this.passwordForm = this.fb.group({
      currentPassword: ['', Validators.required],
      newPassword: ['', [Validators.required, Validators.minLength(6)]],
      confirmPassword: ['', Validators.required]
    }, { validators: this.passwordMatchValidator });

    this.twoFACodeForm = this.fb.group({
      code: ['', [Validators.required, Validators.pattern(/^\d{6}$/)]]
    });

    // Load full profile from server
    if (user?.id) {
      this.userService.getById(user.id).subscribe({
        next: (res) => {
          const u = res.data;
          this.profileForm.patchValue({
            name: u.name,
            address: u.address || '',
            idNumber: u.idNumber || '',
            profilePicture: u.profilePicture || ''
          });
          this.twoFAEnabled = u.twoFactorEnabled || false;
        }
      });
    }
  }

  passwordMatchValidator(group: AbstractControl): { [key: string]: boolean } | null {
    const newPass = group.get('newPassword')?.value;
    const confirm = group.get('confirmPassword')?.value;
    return newPass === confirm ? null : { passwordMismatch: true };
  }

  saveProfile(): void {
    if (this.profileForm.invalid) return;
    this.saving = true;
    this.error = '';
    this.success = '';

    const userId = this.authService.currentUser?.id!;
    const formVal = this.profileForm.value;

    // Build payload based on role — only allowed fields
    const payload: any = {
      profilePicture: formVal.profilePicture || null
    };
    if (this.isAdmin || this.isResponsable) {
      payload.name = formVal.name;
      payload.address = formVal.address;
    }
    if (this.isAdmin) {
      payload.idNumber = formVal.idNumber;
    }
    // Email is never sent

    this.userService.updateProfile(userId, payload).subscribe({
      next: (res) => {
        this.success = 'Profile updated successfully!';
        this.saving = false;
        this.authService.updateCurrentUser({
          name: res.data?.name || this.authService.currentUser?.name,
          profilePicture: res.data?.profilePicture
        });
      },
      error: (err) => {
        this.error = err?.error?.message || 'Update failed. Please try again.';
        this.saving = false;
      }
    });
  }

  savePassword(): void {
    if (this.passwordForm.invalid) return;
    this.saving = true;
    this.error = '';
    this.success = '';

    const userId = this.authService.currentUser?.id!;
    const newPass = this.passwordForm.value.newPassword;

    this.userService.updateProfile(userId, { password: newPass }).subscribe({
      next: () => {
        this.success = 'Password changed successfully!';
        this.saving = false;
        this.passwordForm.reset();
      },
      error: (err) => {
        this.error = err?.error?.message || 'Password change failed';
        this.saving = false;
      }
    });
  }

  // --- 2FA Methods ---

  setup2FA(): void {
    this.error = '';
    this.saving = true;
    this.userService.setup2FA().subscribe({
      next: (res) => {
        this.twoFASecret = res.data?.secret;
        this.twoFAQrUri = res.data?.qrUri;
        this.twoFAStep = 'verify';
        this.twoFACodeForm.reset();
        this.saving = false;
      },
      error: (err) => {
        this.error = err?.error?.message || '2FA setup failed';
        this.saving = false;
      }
    });
  }

  verify2FA(): void {
    if (this.twoFACodeForm.invalid) return;
    this.error = '';
    this.saving = true;
    const code = this.twoFACodeForm.value.code;

    this.userService.verify2FA(code).subscribe({
      next: () => {
        this.twoFAEnabled = true;
        this.twoFAStep = 'idle';
        this.success = '2FA enabled successfully! Your account is now more secure.';
        this.saving = false;
        this.twoFACodeForm.reset();
      },
      error: (err) => {
        this.error = err?.error?.message || 'Invalid code. Please try again.';
        this.saving = false;
      }
    });
  }

  startDisable2FA(): void {
    this.twoFAStep = 'disable';
    this.twoFACodeForm.reset();
    this.error = '';
  }

  disable2FA(): void {
    if (this.twoFACodeForm.invalid) return;
    this.error = '';
    this.saving = true;
    const code = this.twoFACodeForm.value.code;

    this.userService.disable2FA(code).subscribe({
      next: () => {
        this.twoFAEnabled = false;
        this.twoFAStep = 'idle';
        this.success = '2FA has been disabled.';
        this.saving = false;
        this.twoFACodeForm.reset();
      },
      error: (err) => {
        this.error = err?.error?.message || 'Invalid code.';
        this.saving = false;
      }
    });
  }

  cancelTwoFA(): void {
    this.twoFAStep = 'idle';
    this.twoFACodeForm.reset();
    this.error = '';
  }

  get currentUser() { return this.authService.currentUser; }

  get isAdmin(): boolean { return this.authService.hasRole('ADMIN'); }
  get isResponsable(): boolean { return this.authService.hasRole('RESPONSABLE'); }
  get isTechnician(): boolean { return this.authService.hasRole('TECHNICIAN'); }

  getRoleLabel(): string {
    const map: any = { ADMIN: 'Administrator', RESPONSABLE: 'Responsable', TECHNICIAN: 'Technician' };
    return map[this.currentUser?.role || ''] || '';
  }

  get avatarInitial(): string {
    return this.currentUser?.name?.charAt(0).toUpperCase() || 'U';
  }

  /** Build the Google Charts QR code image URL from the otpauth URI */
  get qrCodeImageUrl(): string {
    if (!this.twoFAQrUri) return '';
    return `https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(this.twoFAQrUri)}`;
  }
}