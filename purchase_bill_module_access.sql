/* ============================================================================
   Purchase Bill scan module — grant the module to Rashi's group.

   ⚠ RUN THIS ON THE **MASTER** DATABASE (where master_genappmodules lives —
   the one general.php reaches via db::getInstanceMaster(), NOT the Rashi
   tenant DB). Idempotent: safe to run more than once.

   The app expects this module to be ID 13 (HomeScreen.js MODULE_CONFIG[13]).
   After running, check the printed PurchaseBillModuleID:
     - if it is 13  → done, the tile maps automatically.
     - if it is NOT 13 → send the value back so MODULE_CONFIG can be re-keyed
       (or use the IDENTITY_INSERT block below to force ID 13).
   ============================================================================ */

SET NOCOUNT ON;

/* 1) Insert the module if it isn't there yet. */
IF NOT EXISTS (SELECT 1 FROM master_genappmodules WHERE Label = 'Purchase Bill')
    INSERT INTO master_genappmodules (Label, isActive) VALUES ('Purchase Bill', 1);

DECLARE @ModID INT = (SELECT TOP 1 ID FROM master_genappmodules WHERE Label = 'Purchase Bill');

/* 2) Map it to GroupID 20 (Rashi's group — confirmed via users.GroupID for
   Rashi's LastCompanyID 26/73; the same group already has LR Entry, module
   id 5, mapped). */
IF NOT EXISTS (SELECT 1 FROM map_GenAppModule_Group WHERE GenAppModuleID = @ModID AND GroupID = 20)
    INSERT INTO map_GenAppModule_Group (GenAppModuleID, GroupID) VALUES (@ModID, 20);

/* 3) This is the ID that must match HomeScreen MODULE_CONFIG (expected 13). */
SELECT @ModID AS PurchaseBillModuleID;

/* ----------------------------------------------------------------------------
   OPTIONAL — force the module to ID 13 (only if the auto-assigned ID above is
   not 13 and ID 13 is free). Run instead of step 1:

   SET IDENTITY_INSERT master_genappmodules ON;
   INSERT INTO master_genappmodules (ID, Label, isActive) VALUES (13, 'Purchase Bill', 1);
   SET IDENTITY_INSERT master_genappmodules OFF;
   ---------------------------------------------------------------------------- */
