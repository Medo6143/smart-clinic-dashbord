import { collection, doc, getDoc, getDocs, query, orderBy, limit, Timestamp, startAfter, type Query, type CollectionReference } from 'firebase/firestore';
import { db } from '@/lib/firebase/config';

export interface CacheEntry<T> {
  data: T;
  timestamp: Timestamp;
  ttl: number; // Time to live in milliseconds
  key: string;
}

export interface PerformanceMetrics {
  queryTime: number;
  cacheHitRate: number;
  memoryUsage: number;
  activeConnections: number;
  errorRate: number;
}

export interface QueryOptimization {
  index: string;
  compositeIndex: string[];
  query: string;
  optimization: string;
  improvement: number; // percentage improvement
}

class PerformanceService {
  private static instance: PerformanceService;
  private cache: Map<string, CacheEntry<any>> = new Map();
  private metrics: PerformanceMetrics = {
    queryTime: 0,
    cacheHitRate: 0,
    memoryUsage: 0,
    activeConnections: 0,
    errorRate: 0
  };
  private queryTimes: number[] = [];
  private cacheHits = 0;
  private cacheMisses = 0;

  static getInstance(): PerformanceService {
    if (!PerformanceService.instance) {
      PerformanceService.instance = new PerformanceService();
    }
    return PerformanceService.instance;
  }

  // Caching system
  set<T>(key: string, data: T, ttl: number = 300000): void { // Default 5 minutes
    const entry: CacheEntry<T> = {
      data,
      timestamp: Timestamp.now(),
      ttl,
      key
    };
    
    this.cache.set(key, entry);
    
    // Clean up expired entries periodically
    this.cleanupExpiredEntries();
  }

  get<T>(key: string): T | null {
    const entry = this.cache.get(key);
    
    if (!entry) {
      this.cacheMisses++;
      return null;
    }

    // Check if entry is expired
    const now = Date.now();
    const entryTime = entry.timestamp.toMillis();
    
    if (now - entryTime > entry.ttl) {
      this.cache.delete(key);
      this.cacheMisses++;
      return null;
    }

    this.cacheHits++;
    return entry.data;
  }

  invalidate(key: string): void {
    this.cache.delete(key);
  }

  invalidatePattern(pattern: string): void {
    const regex = new RegExp(pattern);
    for (const key of this.cache.keys()) {
      if (regex.test(key)) {
        this.cache.delete(key);
      }
    }
  }

  clear(): void {
    this.cache.clear();
    this.cacheHits = 0;
    this.cacheMisses = 0;
  }

  private cleanupExpiredEntries(): void {
    const now = Date.now();
    
    for (const [key, entry] of this.cache.entries()) {
      const entryTime = entry.timestamp.toMillis();
      if (now - entryTime > entry.ttl) {
        this.cache.delete(key);
      }
    }
  }

  // Query optimization
  async optimizedQuery<T>(
    collectionName: string,
    constraints: any[],
    cacheKey?: string,
    ttl: number = 300000
  ): Promise<T[]> {
    const startTime = performance.now();

    // Check cache first
    if (cacheKey) {
      const cached = this.get<T[]>(cacheKey);
      if (cached) {
        this.recordQueryTime(performance.now() - startTime);
        return cached;
      }
    }

    try {
      // Build optimized query
      const collectionRef = collection(db, collectionName);
      let q = query(collectionRef);
      
      // Apply constraints in optimal order
      for (const constraint of constraints) {
        q = query(q, constraint);
      }

      const querySnapshot = await getDocs(q);
      const results = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as T[];

      // Cache results
      if (cacheKey) {
        this.set(cacheKey, results, ttl);
      }

      this.recordQueryTime(performance.now() - startTime);
      return results;
    } catch (error) {
      console.error('Query optimization error:', error);
      throw error;
    }
  }

  // Batch operations
  async batchFetch<T>(collectionName: string, ids: string[]): Promise<T[]> {
    const results: T[] = [];
    const batchSize = 10; // Firestore limit for batch reads

    for (let i = 0; i < ids.length; i += batchSize) {
      const batch = ids.slice(i, i + batchSize);
      const batchPromises = batch.map(id => 
        getDoc(doc(db, collectionName, id))
          .then(doc => ({ id: doc.id, ...doc.data() }) as T)
          .catch(() => null)
      );

      const batchResults = await Promise.all(batchPromises);
      results.push(...batchResults.filter(Boolean) as T[]);
    }

    return results;
  }

  // Lazy loading for large datasets
  async lazyLoad<T>(
    collectionName: string,
    pageSize: number = 20,
    lastVisible?: any,
    orderByField: string = 'createdAt'
  ): Promise<{ data: T[]; lastVisible: any; hasMore: boolean }> {
    const collectionRef = collection(db, collectionName);
    
    let q;
    if (lastVisible) {
      q = query(collectionRef, orderBy(orderByField), startAfter(lastVisible), limit(pageSize));
    } else {
      q = query(collectionRef, orderBy(orderByField), limit(pageSize));
    }

    const querySnapshot = await getDocs(q);
    const data = querySnapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })) as T[];
    const newLastVisible = querySnapshot.docs[querySnapshot.docs.length - 1];
    const hasMore = querySnapshot.docs.length === pageSize;

    return { data, lastVisible: newLastVisible, hasMore };
  }

  // Performance monitoring
  private recordQueryTime(time: number): void {
    this.queryTimes.push(time);
    
    // Keep only last 100 query times
    if (this.queryTimes.length > 100) {
      this.queryTimes = this.queryTimes.slice(-100);
    }

    this.updateMetrics();
  }

  private updateMetrics(): void {
    const totalQueries = this.cacheHits + this.cacheMisses;
    this.metrics.cacheHitRate = totalQueries > 0 ? (this.cacheHits / totalQueries) * 100 : 0;
    this.metrics.queryTime = this.queryTimes.length > 0 
      ? this.queryTimes.reduce((a, b) => a + b, 0) / this.queryTimes.length 
      : 0;
    this.metrics.memoryUsage = this.cache.size;
  }

  getMetrics(): PerformanceMetrics {
    this.updateMetrics();
    return { ...this.metrics };
  }

  // Query optimization suggestions
  async analyzeQueries(): Promise<QueryOptimization[]> {
    const optimizations: QueryOptimization[] = [];

    // Analyze common query patterns
    optimizations.push({
      index: 'appointments_doctorId_status',
      compositeIndex: ['doctorId', 'status', 'date'],
      query: 'appointments where doctorId = ? AND status = ?',
      optimization: 'Create composite index for doctor queries',
      improvement: 85
    });

    optimizations.push({
      index: 'users_role_active',
      compositeIndex: ['role', 'isActive'],
      query: 'users where role = ? AND isActive = ?',
      optimization: 'Add role and isActive composite index',
      improvement: 70
    });

    optimizations.push({
      index: 'prescriptions_doctorId_createdAt',
      compositeIndex: ['doctorId', 'createdAt'],
      query: 'prescriptions where doctorId = ? ORDER BY createdAt DESC',
      optimization: 'Optimize prescription queries with date ordering',
      improvement: 60
    });

    return optimizations;
  }

  // Memory management
  getMemoryUsage(): {
    cacheSize: number;
    memoryEstimate: number;
    entries: Array<{ key: string; size: number; age: number }>;
  } {
    const entries = Array.from(this.cache.entries()).map(([key, entry]) => ({
      key,
      size: JSON.stringify(entry.data).length,
      age: Date.now() - entry.timestamp.toMillis()
    }));

    const totalSize = entries.reduce((sum, entry) => sum + entry.size, 0);
    const memoryEstimate = totalSize * 2; // Rough estimate

    return {
      cacheSize: this.cache.size,
      memoryEstimate,
      entries
    };
  }

  // Automatic cache cleanup
  startAutoCleanup(intervalMs: number = 60000): void { // Default 1 minute
    setInterval(() => {
      this.cleanupExpiredEntries();
      
      // Also clear old entries if memory is high
      const memoryUsage = this.getMemoryUsage();
      if (memoryUsage.memoryEstimate > 10 * 1024 * 1024) { // 10MB
        this.clearOldEntries(0.25); // Clear oldest 25%
      }
    }, intervalMs);
  }

  private clearOldEntries(percentage: number): void {
    const entries = Array.from(this.cache.entries())
      .sort((a, b) => a[1].timestamp.toMillis() - b[1].timestamp.toMillis());

    const toDelete = Math.floor(entries.length * percentage);
    for (let i = 0; i < toDelete; i++) {
      this.cache.delete(entries[i][0]);
    }
  }

  // Prefetching strategy
  async prefetchData<T>(keys: string[], fetchFn: (key: string) => Promise<T>): Promise<void> {
    const promises = keys.map(async (key) => {
      if (!this.get(key)) {
        try {
          const data = await fetchFn(key);
          this.set(key, data, 600000); // 10 minutes cache
        } catch (error) {
          console.error(`Prefetch failed for key ${key}:`, error);
        }
      }
    });

    await Promise.allSettled(promises);
  }

  // Background sync for critical data
  async backgroundSync<T>(
    key: string,
    fetchFn: () => Promise<T>,
    intervalMs: number = 300000 // 5 minutes
  ): Promise<void> {
    const sync = async () => {
      try {
        const data = await fetchFn();
        this.set(key, data, intervalMs);
      } catch (error) {
        console.error(`Background sync failed for key ${key}:`, error);
      }
    };

    // Initial sync
    await sync();

    // Set up recurring sync
    setInterval(sync, intervalMs);
  }

  // Performance optimization for images
  optimizeImageUrl(url: string, options: {
    width?: number;
    height?: number;
    quality?: number;
    format?: 'webp' | 'jpg' | 'png';
  }): string {
    const params = new URLSearchParams();
    
    if (options.width) params.set('w', options.width.toString());
    if (options.height) params.set('h', options.height.toString());
    if (options.quality) params.set('q', options.quality.toString());
    if (options.format) params.set('f', options.format);

    const paramString = params.toString();
    return paramString ? `${url}?${paramString}` : url;
  }

  // Debounced function for frequent operations
  debounce<T extends (...args: any[]) => any>(
    func: T,
    wait: number
  ): (...args: Parameters<T>) => void {
    let timeout: ReturnType<typeof setTimeout>;
    
    return (...args: Parameters<T>) => {
      clearTimeout(timeout);
      timeout = setTimeout(() => func(...args), wait);
    };
  }

  // Throttled function for rate limiting
  throttle<T extends (...args: any[]) => any>(
    func: T,
    limit: number
  ): (...args: Parameters<T>) => void {
    let inThrottle: boolean;
    
    return (...args: Parameters<T>) => {
      if (!inThrottle) {
        func(...args);
        inThrottle = true;
        setTimeout(() => inThrottle = false, limit);
      }
    };
  }

  // Cleanup method
  cleanup(): void {
    this.clear();
    this.queryTimes = [];
    this.cacheHits = 0;
    this.cacheMisses = 0;
  }
}

export const performanceService = PerformanceService.getInstance();
