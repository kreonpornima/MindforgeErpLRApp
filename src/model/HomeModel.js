export class HomeModel {
  constructor(data = {}) {
    this.data = data.data || null;
    this.error = data.error ?? null;
    this.msg = data.msg || '';
    this.appAccess = data.data?.app_access || [];
    // Packing Challan (module 10) is server-driven: mapped to its AiGroup in
    // Main.dbo.map_GenAppModule_Group (e.g. group 51 = Lobson). It shows as a
    // tile automatically wherever that mapping grants it — no client injection.
  }
}
