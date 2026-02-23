export interface DatabaseHealthCheck {
  isHealthy(): Promise<boolean>;
}
