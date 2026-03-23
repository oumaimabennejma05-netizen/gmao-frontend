import { Component, OnInit, AfterViewChecked, ElementRef, ViewChild } from '@angular/core';
import { AiService } from '../../core/services/ai.service';
import { MachineService } from '../../core/services/machine.service';
import { AiChatMessage } from '../../models/ai.model';
import { Machine } from '../../models/machine.model';

@Component({
  selector: 'app-ai-chat',
  templateUrl: './ai-chat.component.html',
  styleUrls: ['./ai-chat.component.scss']
})
export class AiChatComponent implements OnInit, AfterViewChecked {
  @ViewChild('chatBody') chatBodyRef!: ElementRef;

  messages: AiChatMessage[] = [];
  machines: Machine[] = [];
  selectedMachineId: number | null = null;
  userInput = '';
  loading = false;
  private shouldScroll = false;

  quickQuestions = [
    'Quelles machines sont à risque critique ?',
    'Donne-moi un aperçu de tous les états des machines',
    'Quelles machines nécessitent une maintenance prochainement ?',
    'Affiche les alertes de température',
    'Prédire les pannes potentielles',
    'Combien de machines sont opérationnelles ?'
  ];

  constructor(
    private aiService: AiService,
    private machineService: MachineService
  ) {}

  ngOnInit(): void {
    this.machineService.getAll().subscribe({
      next: (res) => { this.machines = res.data || []; }
    });

    // Message de bienvenue
    this.messages.push({
      role: 'ai',
      content: `Bonjour ! Je suis votre assistant IA GMAO. Je peux vous aider avec :
• Analyse de l'état des machines et évaluation des risques
• Prédictions de pannes et stratégies de prévention
• Recommandations de planification de maintenance
• Alertes critiques et conseils d'urgence

Vous pouvez me poser des questions sur votre parc industriel, ou sélectionner une machine spécifique pour une analyse détaillée.`,
      severity: 'INFO',
      timestamp: new Date()
    });
  }

  ngAfterViewChecked(): void {
    if (this.shouldScroll) {
      this.scrollToBottom();
      this.shouldScroll = false;
    }
  }

  sendMessage(): void {
    const msg = this.userInput.trim();
    if (!msg || this.loading) return;

    this.messages.push({ role: 'user', content: msg, timestamp: new Date() });
    this.userInput = '';
    this.loading = true;
    this.shouldScroll = true;

    this.aiService.chat(msg, this.selectedMachineId || undefined).subscribe({
      next: (res) => {
        const data = res.data;
        this.messages.push({
          role: 'ai',
          content: data.message,
          severity: data.severity,
          timestamp: new Date(data.timestamp || new Date())
        });
        this.loading = false;
        this.shouldScroll = true;
      },
      error: () => {
        this.messages.push({
          role: 'ai',
          content: 'Désolé, j\'ai rencontré une erreur. Veuillez réessayer.',
          severity: 'INFO',
          timestamp: new Date()
        });
        this.loading = false;
        this.shouldScroll = true;
      }
    });
  }

  useQuickQuestion(q: string): void {
    this.userInput = q;
    this.sendMessage();
  }

  onKeyDown(event: KeyboardEvent): void {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      this.sendMessage();
    }
  }

  clearChat(): void {
    this.messages = [{
      role: 'ai',
      content: 'Discussion effacée. Comment puis-je vous aider avec vos machines ?',
      severity: 'INFO',
      timestamp: new Date()
    }];
  }

  private scrollToBottom(): void {
    try {
      if (this.chatBodyRef) {
        this.chatBodyRef.nativeElement.scrollTop = this.chatBodyRef.nativeElement.scrollHeight;
      }
    } catch {}
  }

  getSeverityClass(sev?: string): string {
    if (!sev) return '';
    return sev.toLowerCase();
  }

  get selectedMachineName(): string {
    if (!this.selectedMachineId) return 'Toutes les machines';
    return this.machines.find(m => m.id === this.selectedMachineId)?.name || '';
  }
}