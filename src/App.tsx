/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { MotionConfig } from 'motion/react';
import { AdminView } from './components/AdminView';
import { AgentActivityView } from './components/AgentActivityView';
import { AuthPages } from './components/AuthPages';
import { ConfirmDialog } from './components/ConfirmDialog';
import { DashboardView } from './components/DashboardView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ItemsCatalogView } from './components/ItemsCatalogView';
import { LandingPage } from './components/LandingPage';
import { MatchingView } from './components/MatchingView';
import { RecoveryView } from './components/RecoveryView';
import { ReportItemForm } from './components/ReportItemForm';
import { ToastContainer } from './components/ToastContainer';
import { VerificationView } from './components/VerificationView';
import { WorkspaceLayout } from './components/WorkspaceLayout';
import {
  ActivityHistoryView,
  NotificationsView,
  SettingsView,
} from './components/WorkspaceSubViews';
import { ReclaimProvider, useReclaim } from './services/store';

const ReclaimRouter: React.FC = () => {
  const { view, authReady, isAuthenticated } = useReclaim();

  if (view === 'landing') {
    return <LandingPage />;
  }

  if (view === 'login' || view === 'signup' || view === 'forgot-password') {
    return <AuthPages mode={view} />;
  }

  if (!authReady) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F8F8F6]">
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#EAEAF0] border-t-[#6558D3]" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <AuthPages mode="login" />;
  }

  return (
    <WorkspaceLayout>
      {view === 'dashboard' && <DashboardView />}
      {view === 'lost-items' && <ItemsCatalogView mode="lost" />}
      {view === 'found-items' && <ItemsCatalogView mode="found" />}
      {view === 'report-lost' && <ReportItemForm key="lost" mode="lost" />}
      {view === 'report-found' && <ReportItemForm key="found" mode="found" />}
      {view === 'matching' && <MatchingView />}
      {view === 'verification' && <VerificationView />}
      {view === 'recovery' && <RecoveryView />}
      {view === 'activity' && <AgentActivityView />}
      {view === 'history' && <ActivityHistoryView />}
      {view === 'notifications' && <NotificationsView />}
      {view === 'settings' && <SettingsView />}
      {view === 'admin' && <AdminView />}
    </WorkspaceLayout>
  );
};

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ErrorBoundary>
        <ReclaimProvider>
          <ReclaimRouter />
          <ToastContainer />
          <ConfirmDialog />
        </ReclaimProvider>
      </ErrorBoundary>
    </MotionConfig>
  );
}
