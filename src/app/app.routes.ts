import { Routes } from '@angular/router';
import {DashboardComponent} from './dashboard/dashboard.component';
import {ProxiesComponent} from './proxies/proxies.component';
import {ProxyDetailComponent} from './proxies/proxy-detail/proxy-detail.component';
import {RegisterComponent} from './auth/register/register.component';
import {LoginComponent} from './auth/login/login.component';
import {ForgotPasswordComponent} from './auth/forgot-password/forgot-password.component';
import {ResetPasswordComponent} from './auth/reset-password/reset-password.component';
import {AuthGuardService} from './services/authorization/auth-guard.service';
import {AccountComponent} from './account/account.component';
import {AuthLoginGuardService} from './services/authorization/auth-login-guard.service';
import {CheckerJudgesComponent} from './checker/judges/checker-judges.component';
import {CheckerSettingsComponent} from './checker/settings/checker-settings.component';
import {RotatingProxiesComponent} from './rotating-proxies/rotating-proxies.component';
import {AdminCheckerComponent} from './admin/admin-checker/admin-checker.component';
import {AdminScraperComponent} from './admin/admin-scraper/admin-scraper.component';
import {AdminPluginsComponent} from './admin/admin-plugins/admin-plugins.component';
import {PluginGeoliteComponent} from './admin/admin-plugins/plugin-geolite/plugin-geolite.component';
import {PluginAbuseIPDBComponent} from './admin/admin-plugins/plugin-abuseipdb/plugin-abuseipdb.component';
import {PluginIPGeolocationComponent} from './admin/admin-plugins/plugin-ipgeolocation/plugin-ipgeolocation.component';
import {PluginSearXNGComponent} from './admin/admin-plugins/plugin-searxng/plugin-searxng.component';
import {AdminBlacklistComponent} from './admin/admin-blacklist/admin-blacklist.component';
import {ScraperComponent} from './scraper/scraper.component';
import {ScrapeSourceDetailComponent} from './scraper/scrape-source-detail/scrape-source-detail.component';
import {NotificationsComponent} from './notifications/notifications.component';
import {WorkspaceComponent} from './workspace/workspace.component';
import {WorkspaceInvitationsComponent} from './workspace-invitations/workspace-invitations.component';
import {AlertsComponent} from './alerts/alerts.component';

const authGuard = [AuthGuardService];
const loginGuard = [AuthLoginGuardService];

export const routes: Routes = [
  {path: 'register', component: RegisterComponent, canActivate: loginGuard, title: 'Create account · Maglane'},
  {path: 'login', component: LoginComponent, canActivate: loginGuard, title: 'Sign in · Maglane'},
  {path: 'forgot-password', component: ForgotPasswordComponent, title: 'Forgot password · Maglane'},
  {path: 'reset-password', component: ResetPasswordComponent, title: 'Reset password · Maglane'},

  {path: 'global/checker', component: AdminCheckerComponent, canActivate: authGuard, data: {requiresAdmin: true}},
  {path: 'global/scraper', component: AdminScraperComponent, canActivate: authGuard, data: {requiresAdmin: true}},
  {path: 'global/blacklist', component: AdminBlacklistComponent, canActivate: authGuard, data: {requiresAdmin: true}},
  {path: 'plugins', component: AdminPluginsComponent, canActivate: authGuard, data: {requiresAdmin: true}},
  {path: 'plugins/geolite', component: PluginGeoliteComponent, canActivate: authGuard, data: {requiresAdmin: true}},
  {path: 'plugins/abuseipdb', component: PluginAbuseIPDBComponent, canActivate: authGuard, data: {requiresAdmin: true}},
  {path: 'plugins/ipgeolocation', component: PluginIPGeolocationComponent, canActivate: authGuard, data: {requiresAdmin: true}},
  {path: 'plugins/searxng', component: PluginSearXNGComponent, canActivate: authGuard, data: {requiresAdmin: true}},
  {path: 'global/plugins', redirectTo: 'plugins', pathMatch: 'full'},
  {path: 'global/other', redirectTo: 'plugins', pathMatch: 'full'},

  {path: 'account', component: AccountComponent, canActivate: authGuard},
  {path: 'workspace', component: WorkspaceComponent, canActivate: authGuard, data: {title: 'Workspace'}},
  {path: 'alerts', component: AlertsComponent, canActivate: authGuard, data: {title: 'Alerts'}},
  {path: 'invitations', component: WorkspaceInvitationsComponent, canActivate: authGuard, data: {title: 'Invitations'}},
  // Proxies are added from the dialog on the proxy list; keep old links working.
  {path: 'addProxies', redirectTo: 'proxies', pathMatch: 'full'},
  {path: 'rotating', component: RotatingProxiesComponent, canActivate: authGuard},
  {path: 'proxies', component: ProxiesComponent, canActivate: authGuard},
  {path: 'proxies/:id', component: ProxyDetailComponent, canActivate: authGuard},
  {path: 'scraper/:id', component: ScrapeSourceDetailComponent, canActivate: authGuard},
  {path: 'scraper', component: ScraperComponent, canActivate: authGuard},
  {path: 'checker', redirectTo: 'checker/settings', pathMatch: 'full'},
  {path: 'checker/settings', component: CheckerSettingsComponent, canActivate: authGuard},
  {path: 'checker/judges', component: CheckerJudgesComponent, canActivate: authGuard},
  {path: 'notifications', component: NotificationsComponent, canActivate: authGuard},
  {path: 'dashboard', component: DashboardComponent, canActivate: authGuard},
  {path: '', component: DashboardComponent, canActivate: authGuard, pathMatch: 'full'},
  {path: '**', redirectTo: ''},
];
