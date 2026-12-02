import { API_BASE_URL } from './api.config';
import { ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { FormsModule } from '@angular/forms';
import { ItemsApiService, ApiItemCategory, ApiItemRecord } from './items-api.service';
import { AdminClaim, AdminItem, AppNotification, AppUser, AuthApiService, ClaimRecord } from './auth-api.service';

type ItemType = 'Perdido' | 'Encontrado';
type ItemFilter = 'Todos' | ItemType;

interface LostItem {
  id: number | string;
  title: string;
  category: string;
  location: string;
  date: string;
  type: ItemType;
  icon: string;
  color: string;
  description: string;
  imageUrl?: string | null;
  reporterId?: string | null;
}

@Component({
  selector: 'app-root',
  imports: [FormsModule],
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App implements OnInit {
  private readonly itemsApi = inject(ItemsApiService);
  private readonly changeDetector = inject(ChangeDetectorRef);
  protected apiConnected = false;
  protected authReady = false;
  protected query = '';
  protected selectedCategory = 'Todas as categorias';
  protected selectedFilter: ItemFilter = 'Todos';
  protected activeModal: 'report' | 'details' | 'login' | 'claim' | null = null;
  private readonly authApi = inject(AuthApiService);
  protected user: AppUser | null = null;
  protected myClaims: ClaimRecord[] = [];
  protected notifications: AppNotification[] = [];
  protected adminItems: AdminItem[] = [];
  protected adminClaims: AdminClaim[] = [];
  protected adminStats: Partial<Record<string, number>> = {};
  protected googleClientId = '';
  protected claimMessage = '';
  protected reportPhoto: File | null = null;
  protected photoPreview: string | null = null;
  protected selectedItem: LostItem | null = null;
  protected reportType: ItemType = 'Encontrado';
  protected submittedMessage = '';
  protected report = {
    title: '',
    category: '',
    location: '',
    date: '',
    description: '',
  };

  protected readonly categories = [
    'Todas as categorias',
    'Acessórios',
    'Eletrônicos',
    'Material escolar',
    'Garrafas e copos',
    'Documentos',
    'Outros',
  ];

  protected items: LostItem[] = [
    {
      id: 1,
      title: 'Garrafa térmica verde',
      category: 'Garrafas e copos',
      location: 'Biblioteca',
      date: '28 nov, 2026',
      type: 'Encontrado',
      icon: '🧴',
      color: 'mint',
      description: 'Garrafa térmica verde-escura, sem identificação. Encontrada em uma mesa perto da entrada da biblioteca.',
    },
    {
      id: 2,
      title: 'Estojo azul com canetas',
      category: 'Material escolar',
      location: 'Bloco de salas A',
      date: '27 nov, 2026',
      type: 'Perdido',
      icon: '✏️',
      color: 'blue',
      description: 'Estojo azul-marinho com algumas canetas e um marca-texto amarelo. Visto pela última vez no bloco A.',
    },
    {
      id: 3,
      title: 'Fone de ouvido sem fio',
      category: 'Eletrônicos',
      location: 'Laboratório de informática',
      date: '26 nov, 2026',
      type: 'Encontrado',
      icon: '🎧',
      color: 'lavender',
      description: 'Um fone de ouvido sem fio dentro de um estojo preto. Encontrado em uma bancada do laboratório.',
    },
    {
      id: 4,
      title: 'Chaveiro com duas chaves',
      category: 'Acessórios',
      location: 'Pátio central',
      date: '25 nov, 2026',
      type: 'Encontrado',
      icon: '🔑',
      color: 'sand',
      description: 'Chaveiro de tecido azul com duas chaves. Foi deixado na recepção do campus.',
    },
    {
      id: 5,
      title: 'Caderno de capa vermelha',
      category: 'Material escolar',
      location: 'Refeitório',
      date: '24 nov, 2026',
      type: 'Perdido',
      icon: '📕',
      color: 'rose',
      description: 'Caderno universitário de capa vermelha, com anotações de informática. Pode ter ficado no refeitório.',
    },
    {
      id: 6,
      title: 'Óculos de grau com estojo',
      category: 'Acessórios',
      location: 'Auditório',
      date: '22 nov, 2026',
      type: 'Encontrado',
      icon: '👓',
      color: 'peach',
      description: 'Óculos de armação escura guardados em um estojo. Encontrados após uma atividade no auditório.',
    },
  ];

  ngOnInit(): void {
    this.refreshItems();
    this.authApi.me().subscribe({
      next: (user) => { this.user = user; this.authReady = true; this.loadPrivateData(); this.notifyView(); },
      error: () => { this.user = null; this.authReady = true; this.notifyView(); },
    });
    fetch('/app-config.json').then((response) => response.json()).then((config: { googleClientId?: string }) => {
      this.googleClientId = config.googleClientId ?? '';
      this.notifyView();
    }).catch(() => undefined);
  }

  private refreshItems(): void {
    this.itemsApi.listItems().subscribe({
      next: (records) => {
        this.apiConnected = true;
        this.items = records.map((record) => this.fromApi(record));
        this.notifyView();
      },
      error: () => {
        this.apiConnected = false;
        this.notifyView();
      },
    });
  }

  protected get filteredItems(): LostItem[] {
    const normalizedQuery = this.query.trim().toLocaleLowerCase('pt-BR');

    return this.items.filter((item) => {
      const matchesFilter = this.selectedFilter === 'Todos' || item.type === this.selectedFilter;
      const matchesCategory =
        this.selectedCategory === 'Todas as categorias' || item.category === this.selectedCategory;
      const searchableText = [item.title, item.category, item.location, item.description]
        .join(' ')
        .toLocaleLowerCase('pt-BR');
      const matchesQuery = !normalizedQuery || searchableText.includes(normalizedQuery);

      return matchesFilter && matchesCategory && matchesQuery;
    });
  }

  protected openReport(type: ItemType): void {
    if (!this.user) { this.activeModal = 'login'; return; }
    this.reportType = type;
    this.report = { title: '', category: '', location: '', date: '', description: '' };
    this.clearReportPhoto();
    this.submittedMessage = '';
    this.activeModal = 'report';
  }

  protected openDetails(item: LostItem): void {
    this.selectedItem = item;
    this.activeModal = 'details';
  }

  protected closeModal(): void {
    this.activeModal = null;
    this.selectedItem = null;
    this.clearReportPhoto();
  }

  protected selectReportPhoto(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    this.clearReportPhoto();
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      this.submittedMessage = 'Escolha uma foto JPEG, PNG ou WebP.';
      input.value = '';
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      this.submittedMessage = 'A foto deve ter no máximo 5 MB.';
      input.value = '';
      return;
    }
    this.reportPhoto = file;
    this.photoPreview = URL.createObjectURL(file);
  }

  protected removeReportPhoto(): void {
    this.clearReportPhoto();
  }

  private clearReportPhoto(): void {
    if (this.photoPreview) URL.revokeObjectURL(this.photoPreview);
    this.photoPreview = null;
    this.reportPhoto = null;
  }

  protected submitReport(): void {
    if (!this.report.title || !this.report.category || !this.report.location || !this.report.date) {
      return;
    }

    const [year, month, day] = this.report.date.split('-');

    const payload = {
      title: this.report.title.trim(),
      description: this.report.description.trim() || undefined,
      type: this.reportType === 'Perdido' ? 'LOST' as const : 'FOUND' as const,
      category: this.toApiCategory(this.report.category),
      location: this.report.location.trim(),
      occurredAt: new Date(Number(year), Number(month) - 1, Number(day), 12).toISOString(),
    };

    if (this.apiConnected && this.user) {
      this.itemsApi.createItem(payload, this.reportPhoto ?? undefined).subscribe({
        next: () => { this.closeModal(); this.submittedMessage = 'Anúncio enviado. Ele ficará visível após a revisão da equipe.'; this.notifyView(); },
        error: () => {
          this.submittedMessage = 'Não foi possível salvar no servidor. Tente novamente.';
          this.notifyView();
        },
      });
      return;
    }

    this.submittedMessage = 'A API ainda não está disponível. Tente novamente quando o servidor estiver conectado.';
  }

  protected beginGoogleSignIn(): void {
    if (!this.googleClientId) {
      this.submittedMessage = 'Configure o Google Client ID em frontend/public/app-config.json.';
      return;
    }
    const w = window as any;
    const render = () => setTimeout(() => {
      if (!w.google?.accounts?.id) return;
      w.google.accounts.id.initialize({ client_id: this.googleClientId, callback: (response: { credential: string }) => {
        this.authApi.signIn(response.credential).subscribe({
          next: ({ user }) => { this.user = user; this.authReady = true; this.closeModal(); this.loadPrivateData(); this.submittedMessage = `Bem-vindo(a), ${user.name}!`; this.notifyView(); },
          error: () => { this.submittedMessage = 'Não foi possível validar esta conta IFAL.'; this.notifyView(); },
        });
      } });
      const target = document.getElementById('google-signin-button');
      if (target) w.google.accounts.id.renderButton(target, { theme: 'outline', size: 'large', text: 'continue_with', shape: 'pill', width: 300 });
    }, 0);
    if (w.google?.accounts?.id) { render(); return; }
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client'; script.async = true; script.defer = true; script.onload = render;
    document.head.appendChild(script);
  }

  protected signOut(): void {
    this.authApi.logout().subscribe({ next: () => { this.user = null; this.myClaims = []; this.notifications = []; this.adminItems = []; this.adminClaims = []; this.notifyView(); }, error: () => { this.user = null; this.notifyView(); } });
  }

  protected requestClaim(): void {
    if (!this.user) { this.activeModal = 'login'; return; }
    if (this.selectedItem?.reporterId && this.selectedItem.reporterId === this.user.id) {
      this.closeModal();
      this.submittedMessage = 'Este anúncio foi publicado pela sua conta. Outra pessoa precisa enviar a solicitação de recuperação.';
      return;
    }
    if (!this.apiConnected || typeof this.selectedItem?.id === 'number') {
      this.closeModal();
      this.submittedMessage = 'Este item é apenas demonstrativo. Conecte a API ou escolha um anúncio real para enviar uma solicitação.';
      return;
    }
    this.claimMessage = '';
    this.activeModal = 'claim';
  }

  protected submitClaim(): void {
    if (!this.selectedItem || this.claimMessage.trim().length < 8) return;
    this.authApi.createClaim(String(this.selectedItem.id), this.claimMessage.trim()).subscribe({
      next: () => { this.closeModal(); this.submittedMessage = 'Solicitação enviada para análise da equipe do campus.'; this.loadPrivateData(); this.notifyView(); },
      error: (error: HttpErrorResponse) => { this.submittedMessage = this.claimErrorMessage(error); this.notifyView(); },
    });
  }

  protected reviewItem(id: string, decision: 'APPROVE' | 'REJECT'): void {
    this.authApi.reviewItem(id, decision).subscribe({ next: () => { this.loadPrivateData(); this.refreshItems(); this.notifyView(); } });
  }

  protected decideClaim(id: string, decision: 'APPROVE' | 'REJECT'): void {
    this.authApi.decideClaim(id, decision).subscribe({ next: () => { this.loadPrivateData(); this.notifyView(); } });
  }

  private loadPrivateData(): void {
    this.authApi.myClaims().subscribe({ next: (claims) => { this.myClaims = claims; this.notifyView(); } });
    this.authApi.notifications().subscribe({ next: (notifications) => { this.notifications = notifications; this.notifyView(); } });
    if (this.user?.role === 'ADMIN') {
      this.authApi.adminOverview().subscribe({ next: (stats) => { this.adminStats = stats; this.notifyView(); } });
      this.authApi.adminItems().subscribe({ next: (items) => { this.adminItems = items; this.notifyView(); } });
      this.authApi.adminClaims().subscribe({ next: (claims) => { this.adminClaims = claims; this.notifyView(); } });
    }
  }

  protected get unreadNotificationCount(): number {
    return this.notifications.filter((notification) => !notification.readAt).length;
  }

  protected refreshNotifications(): void {
    this.authApi.notifications().subscribe({ next: (notifications) => { this.notifications = notifications; this.notifyView(); } });
  }

  protected formatNotificationDate(value: string): string {
    return new Date(value).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' });
  }

  protected markNotificationRead(notification: AppNotification): void {
    if (notification.readAt) return;
    this.authApi.markNotificationRead(notification.id).subscribe({
      next: () => { notification.readAt = new Date().toISOString(); this.notifyView(); },
    });
  }

  protected markAllNotificationsRead(): void {
    this.authApi.markAllNotificationsRead().subscribe({
      next: () => {
        const readAt = new Date().toISOString();
        this.notifications = this.notifications.map((notification) => ({ ...notification, readAt }));
        this.notifyView();
      },
    });
  }

  private notifyView(): void {
    this.changeDetector.markForCheck();
  }

  private claimErrorMessage(error: HttpErrorResponse): string {
    if (error.status === 0) return 'Não consegui falar com a API. Confira se o backend está iniciado.';
    if (error.status === 401) return 'Sua sessão expirou. Entre novamente com a conta IFAL.';
    const apiMessage = typeof error.error?.message === 'string' ? error.error.message : '';
    if (apiMessage.includes('already have a pending request')) return 'Você já tem uma solicitação pendente para este item.';
    if (apiMessage.includes('own announcement')) return 'Você não pode solicitar a recuperação do seu próprio anúncio.';
    if (apiMessage.includes('not available for recovery')) return 'Este anúncio não está mais disponível para solicitações.';
    if (error.status === 404) return 'O anúncio não existe no sistema. Atualize a página e escolha um item publicado.';
    return 'Não foi possível enviar a solicitação. Confira os dados e tente novamente.';
  }

  private finishReport(item: LostItem, message: string): void {
    this.items = [item, ...this.items];
    this.selectedFilter = 'Todos';
    this.selectedCategory = 'Todas as categorias';
    this.query = '';
    this.submittedMessage = message;
    this.activeModal = null;
  }

  private fromApi(record: ApiItemRecord): LostItem {
    const categoryNames: Record<ApiItemCategory, string> = {
      ACCESSORIES: 'Acessórios',
      ELECTRONICS: 'Eletrônicos',
      SCHOOL_SUPPLIES: 'Material escolar',
      BOTTLES: 'Garrafas e copos',
      DOCUMENTS: 'Documentos',
      OTHER: 'Outros',
    };
    const category = categoryNames[record.category];
    const colors: Record<ApiItemCategory, string> = {
      ACCESSORIES: 'sand',
      ELECTRONICS: 'lavender',
      SCHOOL_SUPPLIES: 'blue',
      BOTTLES: 'mint',
      DOCUMENTS: 'rose',
      OTHER: 'peach',
    };

    return {
      id: record.id,
      title: record.title,
      category,
      location: record.location,
      date: new Date(record.occurredAt).toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }),
      type: record.type === 'LOST' ? 'Perdido' : 'Encontrado',
      icon: this.iconForCategory(category),
      color: colors[record.category],
      description: record.description || 'Sem detalhes adicionais.',
      imageUrl: record.imageUrl
        ? `${API_BASE_URL}${record.imageUrl}`
        : null,
      reporterId: record.reporterId,
    };
  }

  private toApiCategory(category: string): ApiItemCategory {
    const categories: Record<string, ApiItemCategory> = {
      Acessórios: 'ACCESSORIES',
      Eletrônicos: 'ELECTRONICS',
      'Material escolar': 'SCHOOL_SUPPLIES',
      'Garrafas e copos': 'BOTTLES',
      Documentos: 'DOCUMENTS',
      Outros: 'OTHER',
    };

    return categories[category] ?? 'OTHER';
  }

  private iconForCategory(category: string): string {
    const icons: Record<string, string> = {
      Acessórios: '👜',
      Eletrônicos: '🎧',
      'Material escolar': '📒',
      'Garrafas e copos': '🧴',
      Documentos: '📄',
      Outros: '📦',
    };

    return icons[category] ?? '📦';
  }
}
