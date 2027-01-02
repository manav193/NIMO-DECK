import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Search,
  FolderGit2,
  FolderOpen,
  FileCode2,
  Activity,
  Cloud,
  ShieldCheck,
  Brain,
  Milestone,
  History,
  LayoutDashboard,
  Settings,
  Sun,
  Moon,
  PanelLeft,
  Bell,
  Compass
} from 'lucide-react';
import type { Project } from '@nimo-deck/shared';
import { GithubIcon } from '../common/Icons.js';
import { useDashboard } from '../../context/DashboardContext.js';
import {
  buildCommandPaletteItems,
  filterAndRankCommands,
  type CommandIconId
} from '../../services/command-registry.js';

function renderCommandIcon(iconId: CommandIconId, theme: 'dark' | 'light'): React.ReactNode {
  switch (iconId) {
    case 'overview':
      return <LayoutDashboard size={16} />;
    case 'projects':
      return <FolderGit2 size={16} />;
    case 'explorer':
      return <FileCode2 size={16} />;
    case 'timeline':
      return <Activity size={16} />;
    case 'github':
      return <GithubIcon size={16} />;
    case 'drive':
      return <Cloud size={16} />;
    case 'intelligence':
      return <Brain size={16} />;
    case 'roadmaps':
      return <Milestone size={16} />;
    case 'history':
      return <History size={16} />;
    case 'vault':
      return <ShieldCheck size={16} />;
    case 'settings':
      return <Settings size={16} />;
    case 'project-workspace':
      return <FolderOpen size={16} />;
    case 'theme':
      return theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />;
    case 'sidebar':
      return <PanelLeft size={16} />;
    case 'notifications':
      return <Bell size={16} />;
    case 'onboarding':
      return <Compass size={16} />;
  }
}

export const CommandPalette: React.FC = () => {
  const {
    isCommandPaletteOpen,
    setCommandPaletteOpen,
    setActiveView,
    setSelectedProjectId,
    theme,
    toggleTheme,
    isSidebarCollapsed,
    toggleSidebar,
    setNotificationCenterOpen,
    unreadNotificationsCount,
    setOnboardingOpen,
    service
  } = useDashboard();

  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [projects, setProjects] = useState<Project[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);
  const itemRefs = useRef<Array<HTMLDivElement | null>>([]);

  useEffect(() => {
    if (!isCommandPaletteOpen) return;

    setQuery('');
    setSelectedIndex(0);
    const focusTimer = setTimeout(() => inputRef.current?.focus(), 50);

    let cancelled = false;
    service
      .listProjects()
      .then((list) => {
        if (!cancelled) {
          setProjects(list);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setProjects([]);
        }
      });

    return () => {
      cancelled = true;
      clearTimeout(focusTimer);
    };
  }, [isCommandPaletteOpen, service]);

  const commands = useMemo(
    () =>
      buildCommandPaletteItems(
        {
          projects,
          theme,
          isSidebarCollapsed,
          unreadNotificationsCount
        },
        {
          navigateToView: (view) => setActiveView(view),
          openProject: (projectId) => setSelectedProjectId(projectId),
          toggleTheme,
          toggleSidebar,
          openNotifications: () => setNotificationCenterOpen(true),
          openOnboarding: () => setOnboardingOpen(true),
          closePalette: () => setCommandPaletteOpen(false)
        }
      ),
    [
      projects,
      theme,
      isSidebarCollapsed,
      unreadNotificationsCount,
      setActiveView,
      setSelectedProjectId,
      toggleTheme,
      toggleSidebar,
      setNotificationCenterOpen,
      setOnboardingOpen,
      setCommandPaletteOpen
    ]
  );

  const filtered = useMemo(
    () => filterAndRankCommands(commands, query),
    [commands, query]
  );

  useEffect(() => {
    if (selectedIndex >= filtered.length && filtered.length > 0) {
      setSelectedIndex(0);
    }
  }, [filtered.length, selectedIndex]);

  useEffect(() => {
    const activeNode = itemRefs.current[selectedIndex];
    if (activeNode && typeof activeNode.scrollIntoView === 'function') {
      activeNode.scrollIntoView({ block: 'nearest' });
    }
  }, [selectedIndex]);

  if (!isCommandPaletteOpen) return null;

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev + 1) % Math.max(1, filtered.length));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setSelectedIndex((prev) => (prev - 1 + Math.max(1, filtered.length)) % Math.max(1, filtered.length));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      if (filtered[selectedIndex]) {
        filtered[selectedIndex].action();
      }
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Command Palette"
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 1100,
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'center',
        paddingTop: '12vh',
        backgroundColor: 'rgba(0, 0, 0, 0.75)',
        backdropFilter: 'blur(4px)'
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) setCommandPaletteOpen(false);
      }}
    >
      <div
        style={{
          width: '100%',
          maxWidth: '600px',
          backgroundColor: 'var(--deck-bg-surface)',
          border: '1px solid var(--deck-border)',
          borderRadius: 'var(--deck-radius-xl)',
          boxShadow: 'var(--deck-shadow-lg)',
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column'
        }}
      >
        {/* Search Input Bar */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '12px',
            padding: '14px 18px',
            borderBottom: '1px solid var(--deck-border)'
          }}
        >
          <Search size={18} color="var(--deck-accent-blue)" />
          <input
            ref={inputRef}
            type="text"
            placeholder="Jump to a project, view, or quick action..."
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            onKeyDown={handleKeyDown}
            style={{
              flex: 1,
              backgroundColor: 'transparent',
              border: 'none',
              outline: 'none',
              fontSize: '15px',
              color: 'var(--deck-text-primary)',
              fontFamily: 'inherit'
            }}
          />
          <span style={{ fontSize: '11px', color: 'var(--deck-text-muted)' }}>ESC to close</span>
        </div>

        {/* Results List */}
        <div
          role="listbox"
          aria-label="Command results"
          style={{ maxHeight: '360px', overflowY: 'auto', padding: '8px' }}
        >
          {filtered.length === 0 ? (
            <div style={{ padding: '24px', textAlign: 'center', color: 'var(--deck-text-muted)', fontSize: '13px' }}>
              No projects or commands matching &quot;{query}&quot;
            </div>
          ) : (
            filtered.map((item, idx) => {
              const isSelected = idx === selectedIndex;
              return (
                <div
                  key={item.id}
                  ref={(el) => {
                    itemRefs.current[idx] = el;
                  }}
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => item.action()}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '12px',
                    padding: '10px 14px',
                    borderRadius: 'var(--deck-radius-md)',
                    backgroundColor: isSelected ? 'var(--deck-accent-blue-subtle)' : 'transparent',
                    color: isSelected ? 'var(--deck-accent-blue-light)' : 'var(--deck-text-primary)',
                    cursor: 'pointer',
                    transition: 'all 0.1s ease'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0, flex: 1 }}>
                    <span
                      style={{
                        color: isSelected ? 'var(--deck-accent-blue-light)' : 'var(--deck-text-muted)',
                        flexShrink: 0,
                        display: 'flex'
                      }}
                    >
                      {renderCommandIcon(item.iconId, theme)}
                    </span>
                    <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                      <span
                        style={{
                          fontSize: '13px',
                          fontWeight: isSelected ? 600 : 500,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap'
                        }}
                      >
                        {item.title}
                      </span>
                      {item.subtitle && (
                        <span
                          style={{
                            fontSize: '11px',
                            color: 'var(--deck-text-muted)',
                            fontFamily: item.category === 'Projects' ? 'var(--deck-font-mono)' : 'inherit',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap'
                          }}
                        >
                          {item.subtitle}
                        </span>
                      )}
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                    {item.badge && (
                      <span
                        style={{
                          fontSize: '10px',
                          fontWeight: 600,
                          padding: '2px 6px',
                          borderRadius: 'var(--deck-radius-sm)',
                          backgroundColor: 'var(--deck-bg-surface-elevated)',
                          border: '1px solid var(--deck-border)',
                          color: 'var(--deck-text-secondary)'
                        }}
                      >
                        {item.badge}
                      </span>
                    )}
                    <span
                      style={{
                        fontSize: '11px',
                        color: 'var(--deck-text-muted)',
                        textTransform: 'uppercase',
                        letterSpacing: '0.04em'
                      }}
                    >
                      {item.category}
                    </span>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer Hints */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            padding: '8px 16px',
            borderTop: '1px solid var(--deck-border)',
            backgroundColor: 'var(--deck-bg-navy)',
            fontSize: '11px',
            color: 'var(--deck-text-muted)'
          }}
        >
          <span>↑↓ Navigate · ↵ Open · ESC Close</span>
          <span>
            {filtered.length} {filtered.length === 1 ? 'result' : 'results'}
          </span>
        </div>
      </div>
    </div>
  );
};
