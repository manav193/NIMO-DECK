import { describe, it, expect, vi } from 'vitest';
import type { Project } from '@nimo-deck/shared';
import {
  buildCommandPaletteItems,
  filterAndRankCommands,
  type CommandActionHandlers
} from '../src/services/command-registry.js';
import { DashboardService } from '../src/services/dashboard-service.js';
import { MockDashboardTransport } from '../src/services/mock-transport.js';

function createMockHandlers(): CommandActionHandlers {
  return {
    navigateToView: vi.fn(),
    openProject: vi.fn(),
    toggleTheme: vi.fn(),
    toggleSidebar: vi.fn(),
    openNotifications: vi.fn(),
    openOnboarding: vi.fn(),
    closePalette: vi.fn()
  };
}

const sampleProjects: Project[] = [
  {
    id: 'proj-alpha',
    name: 'NIMO-DECK Core',
    localPath: '/workspace/nimo-deck',
    gitRemoteUrl: 'https://github.com/manav193/NIMO-DECK',
    status: 'ACTIVE',
    createdAt: new Date('2026-11-01T00:00:00Z'),
    updatedAt: new Date('2026-11-09T00:00:00Z')
  },
  {
    id: 'proj-beta',
    name: 'Hermes Local Mesh',
    localPath: '/workspace/hermes-mesh',
    gitRemoteUrl: null,
    status: 'ACTIVE',
    createdAt: new Date('2026-11-05T00:00:00Z'),
    updatedAt: new Date('2026-11-09T00:00:00Z')
  }
];

describe('Command Palette Registry & Search', () => {
  it('includes all 11 dashboard navigation views', () => {
    const handlers = createMockHandlers();
    const items = buildCommandPaletteItems(
      {
        projects: [],
        theme: 'dark',
        isSidebarCollapsed: false,
        unreadNotificationsCount: 0
      },
      handlers
    );

    const expectedViews = [
      'overview',
      'projects',
      'explorer',
      'timeline',
      'github',
      'drive',
      'intelligence',
      'roadmaps',
      'history',
      'vault',
      'settings'
    ];

    for (const view of expectedViews) {
      const cmd = items.find((i) => i.id === `view-${view}`);
      expect(cmd, `Expected command for view "${view}"`).toBeDefined();
      cmd?.action();
      expect(handlers.navigateToView).toHaveBeenCalledWith(view);
    }
    expect(handlers.closePalette).toHaveBeenCalledTimes(expectedViews.length);
  });

  it('builds project quick-jump items with path subtitles and remote/local badges', () => {
    const handlers = createMockHandlers();
    const items = buildCommandPaletteItems(
      {
        projects: sampleProjects,
        theme: 'dark',
        isSidebarCollapsed: false,
        unreadNotificationsCount: 0
      },
      handlers
    );

    const alphaCmd = items.find((i) => i.id === 'project-proj-alpha');
    const betaCmd = items.find((i) => i.id === 'project-proj-beta');

    expect(alphaCmd).toBeDefined();
    expect(alphaCmd?.category).toBe('Projects');
    expect(alphaCmd?.subtitle).toBe('/workspace/nimo-deck');
    expect(alphaCmd?.badge).toBe('GitHub');

    expect(betaCmd).toBeDefined();
    expect(betaCmd?.badge).toBe('Local');

    alphaCmd?.action();
    expect(handlers.openProject).toHaveBeenCalledWith('proj-alpha');
    expect(handlers.closePalette).toHaveBeenCalledTimes(1);
  });

  it('reflects dynamic workspace state in quick actions', () => {
    const handlers = createMockHandlers();
    const items = buildCommandPaletteItems(
      {
        projects: [],
        theme: 'light',
        isSidebarCollapsed: true,
        unreadNotificationsCount: 3
      },
      handlers
    );

    const themeCmd = items.find((i) => i.id === 'action-toggle-theme');
    const sidebarCmd = items.find((i) => i.id === 'action-toggle-sidebar');
    const notifCmd = items.find((i) => i.id === 'action-open-notifications');
    const onboardingCmd = items.find((i) => i.id === 'action-open-onboarding');

    expect(themeCmd?.title).toBe('Switch to Dark Mode');
    expect(sidebarCmd?.title).toBe('Expand Navigation Sidebar');
    expect(notifCmd?.badge).toBe('3 unread');
    expect(onboardingCmd).toBeDefined();

    themeCmd?.action();
    sidebarCmd?.action();
    notifCmd?.action();
    onboardingCmd?.action();

    expect(handlers.toggleTheme).toHaveBeenCalledTimes(1);
    expect(handlers.toggleSidebar).toHaveBeenCalledTimes(1);
    expect(handlers.openNotifications).toHaveBeenCalledTimes(1);
    expect(handlers.openOnboarding).toHaveBeenCalledTimes(1);
    expect(handlers.closePalette).toHaveBeenCalledTimes(4);
  });

  it('filters with multi-token queries across titles, paths, and keywords', () => {
    const handlers = createMockHandlers();
    const items = buildCommandPaletteItems(
      {
        projects: sampleProjects,
        theme: 'dark',
        isSidebarCollapsed: false,
        unreadNotificationsCount: 0
      },
      handlers
    );

    // Match project by path + badge token
    const byPathAndBadge = filterAndRankCommands(items, 'hermes local');
    expect(byPathAndBadge.map((i) => i.id)).toContain('project-proj-beta');
    expect(byPathAndBadge.map((i) => i.id)).not.toContain('project-proj-alpha');

    // Match view by keyword alias
    const byKeyword = filterAndRankCommands(items, 'rollback');
    expect(byKeyword.map((i) => i.id)).toContain('view-vault');

    // Unmatched query returns empty array
    expect(filterAndRankCommands(items, 'nonexistent-xyz-token')).toEqual([]);

    // Empty / whitespace query returns all items unmodified
    expect(filterAndRankCommands(items, '   ')).toHaveLength(items.length);
  });

  it('ranks direct title matches ahead of keyword or subtitle matches', () => {
    const handlers = createMockHandlers();
    const items = buildCommandPaletteItems(
      {
        projects: sampleProjects,
        theme: 'dark',
        isSidebarCollapsed: false,
        unreadNotificationsCount: 0
      },
      handlers
    );

    const ranked = filterAndRankCommands(items, 'NIMO-DECK');
    expect(ranked[0]?.id).toBe('project-proj-alpha');
  });

  it('integrates with DashboardService mock transport project list', async () => {
    const service = new DashboardService(new MockDashboardTransport());
    const projects = await service.listProjects();
    const handlers = createMockHandlers();

    const items = buildCommandPaletteItems(
      {
        projects,
        theme: 'dark',
        isSidebarCollapsed: false,
        unreadNotificationsCount: 1
      },
      handlers
    );

    const projectItems = items.filter((i) => i.category === 'Projects');
    expect(projectItems).toHaveLength(projects.length);
    expect(projectItems[0]?.title).toBe(projects[0].name);
  });
});
