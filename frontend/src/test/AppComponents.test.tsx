import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AppPreviewFrame } from '../components/workspace/AppPreviewFrame';
import { ExplainPlanTree } from '../components/workspace/ExplainPlanTree';
import { CurriculumSidebar } from '../components/workspace/CurriculumSidebar';
import { DashboardPage } from '../pages/DashboardPage';
import { useAppStore } from '../store/useAppStore';

describe('AppPreviewFrame', () => {
  it('renders empty state before query runs', () => {
    render(
      <AppPreviewFrame
        url="trail.example/products"
        template="products"
        appState="empty"
        result={null}
      />
    );
    expect(screen.getByText('No products loaded yet')).toBeInTheDocument();
  });

  it('renders dynamic product cards from real query result', () => {
    render(
      <AppPreviewFrame
        url="trail.example/products"
        template="products"
        appState="populated"
        result={{
          ok: true,
          dataset: 'trail_base',
          workspace_schema: 'ws_u1_trail_base',
          columns: ['record_id', 'display_name', 'gear_group', 'unit_price', 'rating_score'],
          rows: [
            [1, 'Lantern', 'Night Gear', 40, 4.6],
            [2, 'Dry Bag', 'Camp Gear', 120, 4.8],
          ],
          row_count: 2,
          truncated: false,
          execution_ms: 1.2,
          statement_type: 'SELECT',
          mutated_database: false,
          status_message: 'ok',
          source_tables: [],
          highlighted_row_ids: [1, 2],
          join_links: [],
        }}
      />
    );
    expect(screen.getByText('2 rows · 2 cards')).toBeInTheDocument();
    expect(screen.getByText('Lantern')).toBeInTheDocument();
    expect(screen.getByText('Dry Bag')).toBeInTheDocument();
    expect(screen.getByText('$120')).toBeInTheDocument();
  });
});

describe('ExplainPlanTree', () => {
  it('renders PostgreSQL EXPLAIN JSON tree nodes', () => {
    render(
      <ExplainPlanTree
        planJson={{
          'Execution Time': 0.85,
          Plan: {
            'Node Type': 'Index Scan',
            'Relation Name': 'sales_events',
            'Index Name': 'sales_events_pkey',
            'Total Cost': 8.44,
            'Plan Rows': 1,
            'Actual Rows': 1,
            'Actual Total Time': 0.04,
            'Index Cond': '(event_id = 2500)',
          },
        }}
      />
    );
    expect(screen.getByText('Index Scan')).toBeInTheDocument();
    expect(screen.getByText('sales_events_pkey')).toBeInTheDocument();
    expect(screen.getByText('Exec: 0.85 ms')).toBeInTheDocument();
  });
});

describe('CurriculumSidebar', () => {
  it('filters lessons dynamically and triggers selection', () => {
    useAppStore.setState({
      totalLessons: 2,
      modules: [
        {
          id: 'm01',
          order: 1,
          title: 'Database Foundations',
          description: 'Basics',
          difficulty: 'Beginner',
          lessons: [
            {
              id: 'm01-l01',
              slug: 'what-is-a-database',
              module_id: 'm01',
              module_order: 1,
              order: 1,
              title: 'What Is a Database?',
              difficulty: 'Beginner',
              estimated_minutes: 5,
              dataset: 'trail_base',
              learning_objective: 'Learn DBs',
            },
            {
              id: 'm01-l02',
              slug: 'primary-keys',
              module_id: 'm01',
              module_order: 1,
              order: 2,
              title: 'Primary Keys',
              difficulty: 'Beginner',
              estimated_minutes: 5,
              dataset: 'trail_base',
              learning_objective: 'Learn PKs',
            },
          ],
        },
      ],
    });

    const onSelect = vi.fn();
    render(
      <MemoryRouter>
        <CurriculumSidebar activeLessonId="m01-l01" onSelectLesson={onSelect} />
      </MemoryRouter>
    );

    expect(screen.getByText('What Is a Database?')).toBeInTheDocument();
    const filterInput = screen.getByPlaceholderText('Filter lessons...');
    fireEvent.change(filterInput, { target: { value: 'Primary' } });
    expect(screen.queryByText('What Is a Database?')).not.toBeInTheDocument();
    expect(screen.getByText('Primary Keys')).toBeInTheDocument();

    fireEvent.click(screen.getByText('Primary Keys'));
    expect(onSelect).toHaveBeenCalledWith('primary-keys');
  });
});

describe('DashboardPage', () => {
  it('renders Start Learning CTA pointing to Lesson 1', () => {
    render(
      <MemoryRouter>
        <DashboardPage />
      </MemoryRouter>
    );
    expect(
      screen.getByText('What Is a Database, and How Does a Website Use SQL?')
    ).toBeInTheDocument();
    expect(screen.getByText('Start Learning')).toBeInTheDocument();
  });
});
