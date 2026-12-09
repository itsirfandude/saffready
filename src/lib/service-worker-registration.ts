export interface ServiceWorkerRegistrar {
  register(scriptURL: string, options?: RegistrationOptions): Promise<ServiceWorkerRegistration>;
}

export async function registerSaffReadyServiceWorker(
  serviceWorker: ServiceWorkerRegistrar,
  onFailure: (error: unknown) => void = () => {},
) {
  try {
    return await serviceWorker.register("/sw.js", { scope: "/" });
  } catch (error) {
    onFailure(error);
    return null;
  }
}
