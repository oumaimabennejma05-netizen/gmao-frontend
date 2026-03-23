import { Component, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, Validators, AbstractControl, ValidationErrors } from '@angular/forms';
import { UserService } from '../../core/services/user.service';
import { User, Role } from '../../models/user.model';

@Component({
  selector: 'app-users',
  templateUrl: './users.component.html',
  styleUrls: ['./users.component.scss']
})
export class UsersComponent implements OnInit {
  users: User[] = [];
  loading = false;
  showModal = false;
  editingUser: User | null = null;
  userForm!: FormGroup;
  saving = false;
  error = '';
  success = '';
  searchTerm = '';
  filterRole = '';

  roles: Role[] = ['RESPONSABLE', 'TECHNICIAN'];

  constructor(private userService: UserService, private fb: FormBuilder) {}

  ngOnInit(): void {
    this.initForm();
    this.loadUsers();
  }

  // ID Number must be exactly 8 digits
  idNumberValidator(control: AbstractControl): ValidationErrors | null {
    const value = control.value;
    if (!value) return null; // optional
    const regex = /^\d{8}$/;
    return regex.test(value) ? null : { invalidId: true };
  }

  //  Validator pour l'unicité de l'ID
  uniqueIdValidator(control: AbstractControl): ValidationErrors | null {
    const value = control.value;
    if (!value) return null;
    
    // Si c'est une édition et que l'ID n'a pas changé, on ignore la validation
    if (this.editingUser && this.editingUser.idNumber === value) {
      return null;
    }
    
    // Vérifier si l'ID existe déjà dans la liste des utilisateurs
    const exists = this.users.some(user => 
      user.idNumber === value && user.id !== this.editingUser?.id
    );
    
    return exists ? { duplicateId: true } : null;
  }

  // Prevent non-numeric input in ID Number field
  preventNonNumeric(event: KeyboardEvent) {
    const allowed = /[0-9]/;
    if (!allowed.test(event.key)) {
      event.preventDefault();
    }
  }

  passwordValidator(control: AbstractControl): ValidationErrors | null {
    const value = control.value;
    if (!value) return null; // allow empty if editing
    const hasLetter = /[A-Za-z]/.test(value);
    const hasNumber = /[0-9]/.test(value);
    return hasLetter && hasNumber ? null : { passwordInvalid: true };
  }

  initForm(user?: User): void {
    this.userForm = this.fb.group({
      name: [user?.name || '', Validators.required],
      email: [user?.email || '', [Validators.required, Validators.email]],
      password: [
        '',
        user
          ? [this.passwordValidator.bind(this)] // edit: optional but validated
          : [Validators.required, Validators.minLength(6), this.passwordValidator.bind(this)] // create: required
      ],
      role: [user?.role || 'TECHNICIAN', Validators.required],
      address: [user?.address || ''],
      idNumber: [user?.idNumber || '', [
        Validators.required, // Ajouté si vous voulez le rendre obligatoire
        this.idNumberValidator.bind(this),
        this.uniqueIdValidator.bind(this) // NOUVEAU: Ajout du validator d'unicité
      ]],
      profilePicture: [user?.profilePicture || '']
    });
  }

  loadUsers(): void {
    this.loading = true;
    this.userService.getAll().subscribe({
      next: (res) => { 
        this.users = res.data || []; 
        this.loading = false; 
      },
      error: () => { this.loading = false; }
    });
  }

  get filteredUsers(): User[] {
    return this.users.filter(u => {
      const matchSearch = !this.searchTerm ||
        u.name.toLowerCase().includes(this.searchTerm.toLowerCase()) ||
        u.email.toLowerCase().includes(this.searchTerm.toLowerCase());
      const matchRole = !this.filterRole || u.role === this.filterRole;
      return matchSearch && matchRole;
    });
  }

  openCreate(): void {
    this.editingUser = null;
    this.initForm();
    this.showModal = true;
    this.error = '';
    this.success = '';
  }

  openEdit(user: User): void {
    this.editingUser = user;
    this.initForm(user);
    this.showModal = true;
    this.error = '';
    this.success = '';
  }

  closeModal(): void {
    this.showModal = false;
    this.editingUser = null;
    this.error = '';
  }

  save(): void {
    if (this.userForm.invalid) return;
    this.saving = true;
    this.error = '';
    const data = this.userForm.value;

    const obs = this.editingUser
      ? this.userService.update(this.editingUser.id!, data)
      : this.userService.create(data);

    obs.subscribe({
      next: () => {
        this.success = this.editingUser ? 'User updated!' : 'User created!';
        this.saving = false;
        this.closeModal();
        this.loadUsers();
      },
      error: (err) => {
        this.error = err?.error?.message || 'An error occurred';
        this.saving = false;
      }
    });
  }

  delete(user: User): void {
    if (!confirm(`Delete user "${user.name}"?`)) return;
    this.userService.delete(user.id!).subscribe({
      next: () => { this.success = 'User deleted'; this.loadUsers(); },
      error: (err) => { this.error = err?.error?.message || 'Delete failed'; }
    });
  }

  getRoleBadge(role: string): string {
    const map: any = { RESPONSABLE: 'resp-badge', TECHNICIAN: 'tech-badge' };
    return map[role] || '';
  }

  getRoleIcon(role: string): string {
    const map: any = { RESPONSABLE: 'bi-person-badge-fill', TECHNICIAN: 'bi-tools' };
    return map[role] || 'bi-person';
  }
}