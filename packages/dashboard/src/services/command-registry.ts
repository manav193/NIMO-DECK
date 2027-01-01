import type { Project } from '@nimo-deck/shared';
import type { DashboardView } from '../types/navigation.js';

export type CommandCategory =
  | 'Projects'
  | 'Navigation'
  | 'Intelligence'
  | 'Safety & Recovery'
  | 'Quick Actions'
  | 'Settings';

export type CommandIconId =
  | 'overview'
  | 'projects'
  | 'explorer'
  | 'timeline'
  | 'github'
  | 'drive'
  | 'intelligence'
  | 'roadmaps'
  | 'history'
  | 'vault'
  | 'settings'
  | 'project-workspace'
  | 'theme'
  | 'sidebar'
  | 'notifications'
  | 'onboarding';

export interface CommandPaletteItem {
  id: string;
  title: string;
  subtitle?: string;
  category: CommandCategory;
  iconId: CommandIconId;
  keywords: string[];
  badge?: string;
  action: () => void;
}

export interface CommandPaletteContextSnapshot {
  projects: Project[];
  theme: 'dark' | 'light';
  isSidebarCollapsed: boolean;
  unreadNotificationsCount: number;
}

export interface CommandActionHandlers {
  navigateToView: (view: DashboardView) => void;
  openProject: (projectId: string) => void;
  toggleTheme: () => void;
  toggleSidebar: () => void;
  openNotifications: () => void;
  openOnboarding: () => void;
  closePalette: () => void;
}

interface ViewCommandDefinition {
  view: DashboardView;
  title: string;
  subtitle: string;
  category: CommandCategory;
  iconId: CommandIconId;
  keywords: string[];
}

const VIEW_COMMAND_DEFINITIONS: ViewCommandDefinition[] = [
  {
    view: 'overview',
    title: 'Go to Developer Overview',
    subtitle: 'System health, active projects, and sync telemetry',
    category: 'Navigation',
    iconId: 'overview',
    keywords: ['home', 'dashboard', 'summary', 'stats', 'health']
  },
  {
    view: 'projects',
    title: 'View All Registered Projects',
    subtitle: 'Browse, filter, and register local repositories',
    category: 'Navigation',
    iconId: 'projects',
    keywords: ['repositories', 'repos', 'workspaces', 'register']
  },
  {
    view: 'explorer',
    title: 'Open Repository Explorer',
    subtitle: 'Inspect files, diffs, and repository tree',
    category: 'Navigation',
    iconId: 'explorer',
    keywords: ['files', 'tree', 'code', 'diff', 'browse']
  },
  {
    view: 'timeline',
    title: 'Inspect Activity Timeline',
    subtitle: 'Chronological stream of commits, syncs, and backups',
    category: 'Navigation',
    iconId: 'timeline',
    keywords: ['events', 'commits', 'stream', 'logs', 'activity']
  },
  {
    view: 'github',
    title: 'Open GitHub Synchronization',
    subtitle: 'Remote status, mapped repositories, and rate limits',
    category: 'Navigation',
    iconId: 'github',
    keywords: ['git', 'remote', 'push', 'pull', 'prs', 'sync']
  },
  {
    view: 'drive',
    title: 'Open Google Drive Vault',
    subtitle: 'Cloud disaster recovery snapshots and doc mirrors',
    category: 'Safety & Recovery',
    iconId: 'drive',
    keywords: ['backup', 'cloud', 'gdrive', 'mirror', 'disaster']
  },
  {
    view: 'intelligence',
    title: 'Run AI Codebase Intelligence Analysis',
    subtitle: 'Multi-provider analysis, recommendations, and insights',
    category: 'Intelligence',
    iconId: 'intelligence',
    keywords: ['ai', 'llm', 'analysis', 'recommendations', 'audit']
  },
  {
    view: 'roadmaps',
    title: 'View Development Roadmaps',
    subtitle: 'AI-synthesized milestones and engineering plans',
    category: 'Intelligence',
    iconId: 'roadmaps',
    keywords: ['milestones', 'plan', 'planning', 'tasks']
  },
  {
    view: 'history',
    title: 'Open Project History & Changelogs',
    subtitle: 'Persistent project memory and generated release notes',
    category: 'Intelligence',
    iconId: 'history',
    keywords: ['changelog', 'releases', 'memory', 'decisions']
  },
  {
    view: 'vault',
    title: 'Open Vault & Audit Verifier',
    subtitle: 'CAS snapshots, hash-chain verification, and safe restore',
    category: 'Safety & Recovery',
    iconId: 'vault',
    keywords: ['snapshots', 'restore', 'rollback', 'audit', 'cas', 'recovery']
  },
  {
    view: 'settings',
    title: 'Configure Providers & Security Settings',
    subtitle: 'AI providers, credentials, sync preferences, and security',
    category: 'Settings',
    iconId: 'settings',
    keywords: ['preferences', 'credentials', 'config', 'providers', 'security']
  }
];

/**
 * Builds the full set of command palette entries combining live project quick-jump
 * entries, all 11 dashboard views, and workspace quick actions.
 */
export function buildCommandPaletteItems(
  snapshot: CommandPaletteContextSnapshot,
  handlers: CommandActionHandlers
): CommandPaletteItem[] {
  const projectItems: CommandPaletteItem[] = snapshot.projects.map((project) => {
    const keywords = [
      'project',
      'workspace',
      'repo',
      'repository',
      project.localPath,
      project.status.toLowerCase()
    ];
    if (project.gitRemoteUrl) {
      keywords.push(project.gitRemoteUrl, 'github', 'remote');
    } else {
      keywords.push('local');
    }

    return {
      id: `project-${project.id}`,
      title: project.name,
      subtitle: project.localPath,
      category: 'Projects',
      iconId: 'project-workspace',
      badge: project.gitRemoteUrl ? 'GitHub' : 'Local',
      keywords,
      action: () => {
        handlers.openProject(project.id);
        handlers.closePalette();
      }
    };
  });

  const viewItems: CommandPaletteItem[] = VIEW_COMMAND_DEFINITIONS.map((def) => ({
    id: `view-${def.view}`,
    title: def.title,
    subtitle: def.subtitle,
    category: def.category,
    iconId: def.iconId,
    keywords: def.keywords,
    action: () => {
      handlers.navigateToView(def.view);
      handlers.closePalette();
    }
  }));

  const quickActions: CommandPaletteItem[] = [
    {
      id: 'action-toggle-theme',
      title: snapshot.theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode',
      subtitle: 'Toggle command center color theme',
      category: 'Quick Actions',
      iconId: 'theme',
      keywords: ['theme', 'dark', 'light', 'appearance', 'color'],
      action: () => {
        handlers.toggleTheme();
        handlers.closePalette();
      }
    },
    {
      id: 'action-toggle-sidebar',
      title: snapshot.isSidebarCollapsed ? 'Expand Navigation Sidebar' : 'Collapse Navigation Sidebar',
      subtitle: 'Adjust command center workspace layout',
      category: 'Quick Actions',
      iconId: 'sidebar',
      keywords: ['sidebar', 'layout', 'collapse', 'expand', 'navigation'],
      action: () => {
        handlers.toggleSidebar();
        handlers.closePalette();
      }
    },
    {
      id: 'action-open-notifications',
      title: 'Open Notification Center',
      subtitle: 'Inspect sync alerts, backup events, and system notices',
      category: 'Quick Actions',
      iconId: 'notifications',
      badge: snapshot.unreadNotificationsCount > 0 ? `${snapshot.unreadNotificationsCount} unread` : undefined,
      keywords: ['notifications', 'alerts', 'bell', 'unread', 'inbox'],
      action: () => {
        handlers.openNotifications();
        handlers.closePalette();
      }
    },
    {
      id: 'action-open-onboarding',
      title: 'Launch Workspace Setup Wizard',
      subtitle: 'Discover and onboard local Git repositories',
      category: 'Quick Actions',
      iconId: 'onboarding',
      keywords: ['onboarding', 'setup', 'wizard', 'discover', 'import'],
      action: () => {
        handlers.openOnboarding();
        handlers.closePalette();
      }
    }
  ];

  return [...projectItems, ...viewItems, ...quickActions];
}

/**
 * Filters and ranks command palette items using multi-token search across
 * title, subtitle, category, badge, and keywords.
 */
export function filterAndRankCommands(
  items: CommandPaletteItem[],
  rawQuery: string
): CommandPaletteItem[] {
  const normalizedQuery = rawQuery.trim().toLowerCase();
  if (!normalizedQuery) {
    return items;
  }

  const tokens = normalizedQuery.split(/\s+/).filter(Boolean);
  const scored: Array<{ item: CommandPaletteItem; score: number; index: number }> = [];

  for (let index = 0; index < items.length; index++) {
    const item = items[index];
    const title = item.title.toLowerCase();
    const subtitle = (item.subtitle ?? '').toLowerCase();
    const category = item.category.toLowerCase();
    const badge = (item.badge ?? '').toLowerCase();
    const keywords = item.keywords.map((k) => k.toLowerCase());

    let score = 0;
    let allTokensMatched = true;

    if (title === normalizedQuery) {
      score += 120;
    } else if (title.startsWith(normalizedQuery)) {
      score += 80;
    } else if (title.includes(normalizedQuery)) {
      score += 45;
    }

    for (const token of tokens) {
      let tokenScore = 0;

      if (title.startsWith(token)) {
        tokenScore = Math.max(tokenScore, 40);
      } else if (title.includes(token)) {
        tokenScore = Math.max(tokenScore, 25);
      }

      if (category.includes(token) || badge.includes(token)) {
        tokenScore = Math.max(tokenScore, 15);
      }

      if (subtitle.includes(token)) {
        tokenScore = Math.max(tokenScore, 12);
      }

      if (keywords.some((k) => k.includes(token))) {
        tokenScore = Math.max(tokenScore, 10);
      }

      if (tokenScore === 0) {
        allTokensMatched = false;
        break;
      }

      score += tokenScore;
    }

    if (allTokensMatched) {
      scored.push({ item, score, index });
    }
  }

  scored.sort((a, b) => b.score - a.score || a.index - b.index);
  return scored.map((entry) => entry.item);
}
