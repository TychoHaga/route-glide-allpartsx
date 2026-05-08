import React, { Component, ReactNode } from 'react';
import * as Sentry from '@sentry/react';
import { AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';

interface Props {
  children: ReactNode;
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  error?: Error;
  sentryEventId?: string;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    // Always log minimal info (helps debugging in production without exposing secrets)
    console.error('Error caught by boundary:', error);

    // Send to Sentry with component stack + store event id for support
    const eventId = Sentry.captureException(error, {
      contexts: {
        react: {
          componentStack: errorInfo.componentStack,
        },
      },
    });

    this.setState({ sentryEventId: eventId });
  }

  handleReset = () => {
    this.setState({ hasError: false, error: undefined, sentryEventId: undefined });
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      const showDetails = import.meta.env.DEV || new URLSearchParams(window.location.search).has('debug');

      return (
        <div className="min-h-screen flex items-center justify-center p-4 bg-background">
          <Card className="max-w-md w-full p-6">
            <div className="flex flex-col items-center text-center space-y-4">
              <AlertCircle className="h-12 w-12 text-destructive" />
              <h2 className="text-2xl font-bold">Er is iets misgegaan</h2>
              <p className="text-muted-foreground">
                De applicatie heeft een onverwachte fout ondervonden. Probeer de pagina opnieuw te laden.
              </p>

              {this.state.sentryEventId && (
                <p className="text-xs text-muted-foreground">
                  Foutcode: <span className="font-mono">{this.state.sentryEventId}</span>
                </p>
              )}

              {showDetails && this.state.error && (
                <pre className="text-xs text-left bg-muted p-2 rounded overflow-auto max-w-full">
                  {this.state.error.message}
                </pre>
              )}

              <div className="flex gap-2 w-full">
                <Button onClick={this.handleReset} variant="outline" className="flex-1">
                  Opnieuw proberen
                </Button>
                <Button onClick={() => window.location.reload()} className="flex-1">
                  Pagina herladen
                </Button>
              </div>
            </div>
          </Card>
        </div>
      );
    }

    return this.props.children;
  }
}
