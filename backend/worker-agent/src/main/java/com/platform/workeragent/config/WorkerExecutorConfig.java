package com.platform.workeragent.config;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.util.concurrent.*;
import java.util.concurrent.atomic.AtomicInteger;

@Configuration
public class WorkerExecutorConfig {
    private static final Logger log = LoggerFactory.getLogger(WorkerExecutorConfig.class);

    @Value("${platform.worker.executor.core-size:5}")
    private int coreSize;

    @Value("${platform.worker.executor.max-size:20}")
    private int maxSize;

    @Value("${platform.worker.executor.queue-capacity:50}")
    private int queueCapacity;

    @Value("${platform.worker.executor.keep-alive-seconds:60}")
    private int keepAliveSeconds;

    @Bean(name = {"workerBusinessExecutor", "criticalWorkerBusinessExecutor"}, destroyMethod = "shutdown")
    public ThreadPoolExecutor criticalWorkerBusinessExecutor() {
        log.info("Initializing bounded criticalWorkerBusinessExecutor with coreSize={}, maxSize={}, queueCapacity={}", 
                 coreSize, maxSize, queueCapacity);

        ThreadFactory threadFactory = new ThreadFactory() {
            private final AtomicInteger counter = new AtomicInteger(1);
            @Override
            public Thread newThread(Runnable r) {
                Thread t = new Thread(r, "critical-worker-exec-" + counter.getAndIncrement());
                t.setDaemon(false);
                return t;
            }
        };

        RejectedExecutionHandler rejectionHandler = new ThreadPoolExecutor.AbortPolicy();

        return new ThreadPoolExecutor(
                coreSize,
                maxSize,
                keepAliveSeconds,
                TimeUnit.SECONDS,
                new LinkedBlockingQueue<>(queueCapacity),
                threadFactory,
                rejectionHandler
        );
    }

    @Bean(name = "nonCriticalWorkerBusinessExecutor", destroyMethod = "shutdown")
    public ThreadPoolExecutor nonCriticalWorkerBusinessExecutor() {
        // Strict limits to prevent non-critical tasks from overwhelming the worker
        int ncCoreSize = Math.max(1, coreSize / 2);
        int ncMaxSize = Math.max(2, maxSize / 2);
        int ncQueueCapacity = queueCapacity / 2;

        log.info("Initializing bounded nonCriticalWorkerBusinessExecutor with coreSize={}, maxSize={}, queueCapacity={}", 
                 ncCoreSize, ncMaxSize, ncQueueCapacity);

        ThreadFactory threadFactory = new ThreadFactory() {
            private final AtomicInteger counter = new AtomicInteger(1);
            @Override
            public Thread newThread(Runnable r) {
                Thread t = new Thread(r, "noncrit-worker-exec-" + counter.getAndIncrement());
                t.setDaemon(false);
                return t;
            }
        };

        RejectedExecutionHandler rejectionHandler = new ThreadPoolExecutor.AbortPolicy();

        return new ThreadPoolExecutor(
                ncCoreSize,
                ncMaxSize,
                keepAliveSeconds,
                TimeUnit.SECONDS,
                new LinkedBlockingQueue<>(ncQueueCapacity),
                threadFactory,
                rejectionHandler
        );
    }
}
