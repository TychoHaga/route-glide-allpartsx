/**
 * Performance monitoring utilities
 * Tracks Web Vitals and custom performance metrics
 */

interface PerformanceMetric {
  name: string;
  value: number;
  rating: 'good' | 'needs-improvement' | 'poor';
  timestamp: number;
}

class PerformanceMonitor {
  private metrics: PerformanceMetric[] = [];

  /**
   * Log a performance metric
   */
  logMetric(name: string, value: number) {
    const rating = this.getRating(name, value);
    const metric: PerformanceMetric = {
      name,
      value,
      rating,
      timestamp: Date.now()
    };

    this.metrics.push(metric);

    if (import.meta.env.DEV) {
      console.log(`[Performance] ${name}:`, {
        value: `${value.toFixed(2)}ms`,
        rating
      });
    }

    // TODO: Send to analytics service
  }

  /**
   * Get performance rating based on Web Vitals thresholds
   */
  private getRating(name: string, value: number): 'good' | 'needs-improvement' | 'poor' {
    const thresholds: Record<string, [number, number]> = {
      FCP: [1800, 3000],
      LCP: [2500, 4000],
      FID: [100, 300],
      CLS: [0.1, 0.25],
      TTFB: [800, 1800]
    };

    const [good, needsImprovement] = thresholds[name] || [1000, 2000];

    if (value <= good) return 'good';
    if (value <= needsImprovement) return 'needs-improvement';
    return 'poor';
  }

  /**
   * Get all recorded metrics
   */
  getMetrics() {
    return [...this.metrics];
  }

  /**
   * Clear all metrics
   */
  clearMetrics() {
    this.metrics = [];
  }
}

export const performanceMonitor = new PerformanceMonitor();

/**
 * Track component render time
 */
export const measureRender = (componentName: string) => {
  const startTime = performance.now();
  
  return () => {
    const duration = performance.now() - startTime;
    performanceMonitor.logMetric(`${componentName}_render`, duration);
  };
};

/**
 * Track async operation time
 */
export const measureAsync = async <T>(
  name: string,
  operation: () => Promise<T>
): Promise<T> => {
  const startTime = performance.now();
  
  try {
    const result = await operation();
    const duration = performance.now() - startTime;
    performanceMonitor.logMetric(name, duration);
    return result;
  } catch (error) {
    const duration = performance.now() - startTime;
    performanceMonitor.logMetric(`${name}_error`, duration);
    throw error;
  }
};

/**
 * Initialize Web Vitals monitoring
 */
export const initWebVitals = async () => {
  if (typeof window === 'undefined') return;

  try {
    const { onCLS, onFCP, onLCP, onTTFB, onINP } = await import('web-vitals');

    onCLS((metric) => performanceMonitor.logMetric('CLS', metric.value));
    onFCP((metric) => performanceMonitor.logMetric('FCP', metric.value));
    onLCP((metric) => performanceMonitor.logMetric('LCP', metric.value));
    onTTFB((metric) => performanceMonitor.logMetric('TTFB', metric.value));
    onINP((metric) => performanceMonitor.logMetric('INP', metric.value));
  } catch (error) {
    // web-vitals not installed, skip monitoring
  }
};
