import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { describe, it, expect, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { StatusBadge, PriorityBadge, HazardBadge } from '../components/ui/Badges';
import LandingPage from '../pages/LandingPage';
import LoginPage from '../pages/LoginPage';
import { AuthProvider } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';

vi.mock('../api/client', () => ({
  default: {
    get: vi.fn(() =>
      Promise.resolve({
        data: {
          total_complaints: 120,
          resolved_complaints: 62,
          resolution_rate: 51.7,
          active_locations: 15,
          categories_count: 10,
          avg_resolution_hours: 18.4,
        },
      })
    ),
    post: vi.fn(() => Promise.resolve({ data: {} })),
  },
  extractErrorMessage: (e, fb) => fb,
  API_BASE_URL: '/api',
}));

describe('UI Badges', () => {
  it('renders status, priority, and safety hazard badges', () => {
    render(
      <div>
        <StatusBadge status="resolved" />
        <PriorityBadge priority="critical" />
        <HazardBadge />
      </div>
    );
    expect(screen.getByText('Resolved')).toBeInTheDocument();
    expect(screen.getByText(/critical/i)).toBeInTheDocument();
    expect(screen.getByText('Safety Hazard')).toBeInTheDocument();
  });
});

describe('Landing Page', () => {
  it('renders brand headline, how it works, and CTA buttons', async () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <ToastProvider>
            <LandingPage />
          </ToastProvider>
        </AuthProvider>
      </MemoryRouter>
    );
    expect(screen.getByText(/Report Campus Issues in/i)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /How It Works/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Report a Complaint/i })).toBeInTheDocument();
  });
});

describe('Login Page', () => {
  it('switches between Student, Staff, and Admin roles', () => {
    render(
      <MemoryRouter>
        <AuthProvider>
          <ToastProvider>
            <LoginPage />
          </ToastProvider>
        </AuthProvider>
      </MemoryRouter>
    );
    fireEvent.click(screen.getByRole('button', { name: /^Admin$/i }));
    expect(screen.getByRole('button', { name: /Sign in as Admin/i })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Staff$/i }));
    expect(screen.getByRole('button', { name: /Sign in as Staff/i })).toBeInTheDocument();
  });
});
