import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import App from '../src/App';

describe('Frontend App Test Suite', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url, options = {}) => {
        if (url.includes('/health')) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                status: 'healthy',
                version: '1.0.0',
              }),
          });
        }
        if (url.includes('/api/tasks') && options.method === 'POST') {
          const body = JSON.parse(options.body);
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                data: { id: 99, ...body },
              }),
          });
        }
        if (url.includes('/api/tasks/') && options.method === 'PUT') {
          const body = JSON.parse(options.body);
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                data: {
                  id: 1,
                  title: 'Sample Task for Testing',
                  description: 'Testing task description',
                  priority: 'high',
                  ...body,
                },
              }),
          });
        }
        if (url.includes('/api/tasks/') && options.method === 'DELETE') {
          return Promise.resolve({
            ok: true,
            json: () => Promise.resolve({ success: true }),
          });
        }
        if (url.includes('/api/tasks')) {
          return Promise.resolve({
            ok: true,
            json: () =>
              Promise.resolve({
                data: [
                  {
                    id: 1,
                    title: 'Sample Task for Testing',
                    description: 'Testing task description',
                    status: 'todo',
                    priority: 'high',
                  },
                  {
                    id: 2,
                    title: 'Completed Task Item',
                    description: 'Already finished',
                    status: 'completed',
                    priority: 'low',
                  },
                ],
              }),
          });
        }
        return Promise.reject(new Error('Unknown URL'));
      })
    );
  });

  it('renders application header and title', async () => {
    render(<App />);
    expect(screen.getByText('CloudPulse DevSecOps')).toBeInTheDocument();
    expect(
      screen.getByText(/Microservices Task Tracker & Observability Portal/i)
    ).toBeInTheDocument();
  });

  it('displays API health status after fetching', async () => {
    render(<App />);
    await waitFor(() => {
      expect(screen.getByText(/API: healthy/i)).toBeInTheDocument();
    });
  });

  it('renders task list and filters by status', async () => {
    render(<App />);
    await waitFor(() => {
      expect(screen.getByText('Sample Task for Testing')).toBeInTheDocument();
      expect(screen.getByText('Completed Task Item')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: /To Do/i }));
    expect(screen.getByText('Sample Task for Testing')).toBeInTheDocument();
    expect(screen.queryByText('Completed Task Item')).not.toBeInTheDocument();
  });

  it('opens modal and creates a new task', async () => {
    render(<App />);
    await waitFor(() => {
      expect(screen.getByText('Sample Task for Testing')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText(/Add New Task/i));
    expect(screen.getByText('Create New Task')).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText(/Set up ALB/i), {
      target: { value: 'New Automated Task' },
    });
    fireEvent.click(screen.getByText('Save Task'));

    await waitFor(() => {
      expect(screen.getByText('New Automated Task')).toBeInTheDocument();
    });
  });

  it('toggles task status and deletes task', async () => {
    render(<App />);
    await waitFor(() => {
      expect(screen.getByText('Sample Task for Testing')).toBeInTheDocument();
    });

    const toggleButtons = screen.getAllByTitle('Toggle Status');
    fireEvent.click(toggleButtons[0]);

    const deleteButtons = screen.getAllByTitle('Delete Task');
    fireEvent.click(deleteButtons[0]);

    await waitFor(() => {
      expect(
        screen.queryByText('Sample Task for Testing')
      ).not.toBeInTheDocument();
    });
  });
});
