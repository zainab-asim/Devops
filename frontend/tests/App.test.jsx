import { render, screen, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import App from '../src/App';

describe('Frontend App Test Suite', () => {
  beforeEach(() => {
    vi.stubGlobal(
      'fetch',
      vi.fn((url) => {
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

  it('renders task list fetched from API', async () => {
    render(<App />);
    await waitFor(() => {
      expect(screen.getByText('Sample Task for Testing')).toBeInTheDocument();
    });
  });

  it('shows action buttons and stat cards', () => {
    render(<App />);
    expect(screen.getByText(/Add New Task/i)).toBeInTheDocument();
    expect(screen.getByText(/Total Managed Tasks/i)).toBeInTheDocument();
  });
});
