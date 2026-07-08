/* ============================================================================
   Stock Report — grant the module to Pornima's group.

   ⚠ RUN THIS ON THE **MASTER** DATABASE (where master_genappmodules lives —
   the one general.php reaches via db::getInstanceMaster(), NOT the Jainar
   tenant DB). Idempotent: safe to run more than once.

   After running, note the printed StockReportModuleID and send it back so the
   app's MODULE_CONFIG key can be aligned (currently 11 in HomeScreen.js).
   ============================================================================ */

SET NOCOUNT ON;

/* 1) Insert the module if it isn't there yet.
   NOTE: if master_genappmodules has extra NOT NULL columns (icon/sort/etc.),
   add them to this INSERT. Known columns from general.php case 3: ID, Label, isActive. */
IF NOT EXISTS (SELECT 1 FROM master_genappmodules WHERE Label = 'Stock Report')
    INSERT INTO master_genappmodules (Label, isActive) VALUES ('Stock Report', 1);

DECLARE @ModID INT = (SELECT TOP 1 ID FROM master_genappmodules WHERE Label = 'Stock Report');

/* 2) Map it to GroupID 36 (Pornima's effective developer group) if not mapped. */
IF NOT EXISTS (SELECT 1 FROM map_GenAppModule_Group WHERE GenAppModuleID = @ModID AND GroupID = 36)
    INSERT INTO map_GenAppModule_Group (GenAppModuleID, GroupID) VALUES (@ModID, 36);

/* 3) This is the ID to put in HomeScreen MODULE_CONFIG. */
SELECT @ModID AS StockReportModuleID;
