import {
  Component,
  OnInit,
  AfterViewInit,
  OnDestroy,
  ElementRef,
  ViewChild,
  NgZone
} from '@angular/core';

import { AuthService } from '../../core/services/auth.service';
import { ReportService } from '../../core/services/report.service';
import { TaskService } from '../../core/services/task.service';
import { AiService } from '../../core/services/ai.service';

import { DashboardStats, AiPrediction } from '../../models/ai.model';
import { Task } from '../../models/task.model';

import * as echarts from 'echarts';

@Component({
  selector: 'app-dashboard',
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.scss']
})
export class DashboardComponent implements OnInit, AfterViewInit, OnDestroy {

  @ViewChild('machineStatusChart') machineChartRef!: ElementRef<HTMLDivElement>;
  @ViewChild('taskStatusChart') taskChartRef!: ElementRef<HTMLDivElement>;
  @ViewChild('riskChart') riskChartRef!: ElementRef<HTMLDivElement>;

  stats: DashboardStats | null = null;
  recentTasks: Task[] = [];
  criticalPredictions: AiPrediction[] = [];

  loading = true;
  chartsLoaded = false;

  private machineChart?: echarts.ECharts;
  private taskChart?: echarts.ECharts;
  private riskChart?: echarts.ECharts;
  private resizeObserver?: ResizeObserver;

  private viewReady = false;
  private dataReady = false;

  constructor(
    public authService: AuthService,
    private reportService: ReportService,
    private taskService: TaskService,
    private aiService: AiService,
    private ngZone: NgZone
  ) {}

  ngOnInit(): void {
    this.loadData();
  }

  ngAfterViewInit(): void {
    this.viewReady = true;
    this.tryInitCharts();
  }

  ngOnDestroy(): void {
    this.machineChart?.dispose();
    this.taskChart?.dispose();
    this.riskChart?.dispose();
    this.resizeObserver?.disconnect();
  }

  get userName(): string {
    return this.authService.currentUser?.name || '';
  }

  get userRole(): string {
    return this.authService.currentUser?.role || '';
  }

  get isAdminOrResponsable(): boolean {
    const role = this.authService.currentUser?.role;
    return role === 'ADMIN' || role === 'RESPONSABLE';
  }

  loadData(): void {
    this.loading = true;

    if (this.isAdminOrResponsable) {
      this.reportService.getDashboardStats().subscribe({
        next: (res) => {
          this.stats = res.data;
          this.dataReady = true;
          this.tryInitCharts();
          this.loading = false;
        },
        error: () => { this.loading = false; }
      });
    } else {
      this.loading = false;
    }

    this.taskService.getAll().subscribe({
      next: (res) => {
        const tasks: Task[] = res.data || [];
        this.recentTasks = tasks.slice(0, 5);
      }
    });

    if (this.userRole === 'ADMIN') {
      this.aiService.getAllPredictions().subscribe({
        next: (res) => {
          const predictions: AiPrediction[] = res.data || [];
          this.criticalPredictions = predictions
            .filter(p => p.riskScore >= 50)
            .sort((a, b) => b.riskScore - a.riskScore)
            .slice(0, 5);

          if (this.chartsLoaded) {
            this.ngZone.runOutsideAngular(() => setTimeout(() => this.updateRiskChart(), 100));
          }
        }
      });
    }
  }

  private tryInitCharts(): void {
    if (this.viewReady && this.dataReady && !this.chartsLoaded) {
      this.ngZone.runOutsideAngular(() => setTimeout(() => this.initCharts(), 200));
    }
  }

  private initCharts(): void {
    if (!this.stats) return;
    this.chartsLoaded = true;

    const machineColors = ['#2ecc71', '#f39c12', '#e74c3c', '#546e7a'];
    const taskColors = ['#f39c12', '#3498db', '#2ecc71'];

    // Machine Pie
    if (this.machineChartRef) {
      const machineDiv = this.machineChartRef.nativeElement;
      this.machineChart = echarts.init(machineDiv);
      const machineData = [
        { name: 'Opérationnel', value: this.stats.operationalMachines },
        { name: 'Maintenance', value: this.stats.maintenanceMachines },
        { name: 'En panne', value: this.stats.brokenMachines },
        { name: 'Inactif', value: this.stats.totalMachines - this.stats.operationalMachines - this.stats.maintenanceMachines - this.stats.brokenMachines }
      ].filter(item => item.value > 0);

      this.machineChart.setOption({
        backgroundColor: 'transparent',
        tooltip: { trigger: 'item', formatter: '{b}: {c} ({d}%)' },
        series: [{
          type: 'pie',
          radius: ['40%', '60%'],
          data: machineData,
          label: { show: true, formatter: '{b}\n{c} ({d}%)', fontWeight: 'bold', fontSize: 12 },
          itemStyle: { 
            color: (params: any) => machineColors[params.dataIndex], 
            shadowBlur: 10, 
            shadowColor: 'rgba(0,0,0,0.2)', 
            borderColor: '#ffffff', 
            borderWidth: 2 
          }
        }],
        animationDuration: 1000,
        animationEasing: 'cubicOut'
      });

      this.setupResizeObserver(machineDiv, this.machineChart);
    }

    // Task Bar
    if (this.taskChartRef) {
      const taskDiv = this.taskChartRef.nativeElement;
      this.taskChart = echarts.init(taskDiv);
      const categories = ['En attente', 'En cours', 'Terminées'];
      const values = [this.stats.pendingTasks, this.stats.inProgressTasks, this.stats.completedTasks];

      this.taskChart.setOption({
        backgroundColor: 'transparent',
        tooltip: { trigger: 'axis', formatter: (params: any) => `${categories[params[0].dataIndex]}: ${values[params[0].dataIndex]} tâches` },
        xAxis: { type: 'category', data: categories },
        yAxis: { type: 'value' },
        series: [{
          type: 'bar',
          data: values,
          itemStyle: { color: (params: any) => taskColors[params.dataIndex], borderRadius: [5,5,0,0] },
          label: { show: true, position: 'top', fontWeight: 'bold' }
        }],
        animationDuration: 1000,
        animationEasing: 'cubicOut'
      });

      this.setupResizeObserver(taskDiv, this.taskChart);
    }

    this.updateRiskChart();
  }

  private updateRiskChart(): void {
    if (!this.riskChartRef || this.criticalPredictions.length === 0) return;

    const riskDiv = this.riskChartRef.nativeElement;
    this.riskChart = echarts.init(riskDiv);
    const riskData = this.criticalPredictions.map(p => ({ name: p.machineName, value: p.riskScore }));
    const colors = this.criticalPredictions.map(p => p.riskScore >= 75 ? '#e74c3c' : p.riskScore >= 50 ? '#f39c12' : '#2ecc71');

    this.riskChart.setOption({
      backgroundColor: 'transparent',
      tooltip: { trigger: 'item', backgroundColor: 'rgba(0,0,0,0.7)', textStyle: { color: '#fff', fontWeight: 'bold' }, formatter: '{b}: {c}% risque' },
      series: [{
        type: 'pie',
        radius: ['50%', '70%'],
        data: riskData,
        label: { show: true, formatter: '{b}\n{c}%', color: '#fff', fontWeight: 'bold', fontSize: 11 },
        itemStyle: { color: (params: any) => colors[params.dataIndex], shadowBlur: 15, shadowColor: 'rgba(0,0,0,0.5)', borderColor: '#fff', borderWidth: 2 }
      }],
      animationDuration: 1000,
      animationEasing: 'cubicOut'
    });

    this.setupResizeObserver(riskDiv, this.riskChart);
  }

  private setupResizeObserver(div: HTMLDivElement, chart: echarts.ECharts): void {
    if (!this.resizeObserver) {
      this.resizeObserver = new ResizeObserver(() => chart.resize());
    }
    this.resizeObserver.observe(div);
  }

  get completionRate(): number {
    if (!this.stats || this.stats.totalTasks === 0) return 0;
    return Math.round((this.stats.completedTasks / this.stats.totalTasks) * 100);
  }

  get healthRate(): number {
    if (!this.stats || this.stats.totalMachines === 0) return 0;
    return Math.round((this.stats.operationalMachines / this.stats.totalMachines) * 100);
  }

  // --- Priority / Status Classes + French Labels ---
  getPriorityClass(priority: string): string {
    switch (priority?.toLowerCase()) {
      case 'critical': return 'priority-critical';
      case 'high': return 'priority-high';
      case 'medium': return 'priority-medium';
      case 'low': return 'priority-low';
      default: return 'priority-default';
    }
  }

  getPriorityLabel(priority: string): string {
    switch (priority?.toLowerCase()) {
      case 'critical': return 'Critique';
      case 'high': return 'Élevée';
      case 'medium': return 'Moyenne';
      case 'low': return 'Basse';
      default: return priority;
    }
  }

  getStatusClass(status: string): string {
    switch (status?.toLowerCase()) {
      case 'approved': return 'status-approved';
      case 'pending': return 'status-pending';
      case 'in_progress': return 'status-inprogress';
      case 'rejected': return 'status-rejected';
      default: return 'status-default';
    }
  }

  getStatusLabel(status: string): string {
    switch (status?.toLowerCase()) {
      case 'approved': return 'Approuvé';
      case 'pending': return 'En attente';
      case 'in_progress': return 'En cours';
      case 'rejected': return 'Rejeté';
      default: return status;
    }
  }

  getAiRiskClass(riskScore: number): string {
    if (riskScore >= 75) return 'risk-critical';
    if (riskScore >= 50) return 'risk-high';
    return 'risk-low';
  }
}