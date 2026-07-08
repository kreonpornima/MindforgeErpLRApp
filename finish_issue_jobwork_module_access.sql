/* ============================================================================
   Finish Issue to Job Work — grant the module to Pornima's group (Lobson).

   ⚠ RUN THIS ON THE **MASTER** DATABASE (where master_genappmodules lives —
   the one general.php reaches via db::getInstanceMaster(), NOT the Lobson
   tenant DB). Idempotent: safe to run more than once.

   The app expects this module to be ID 12 (HomeScreen.js MODULE_CONFIG[12]).
   After running, check the printed FinishIssueJobWorkModuleID:
     - if it is 12  → done, the tile maps automatically.
     - if it is NOT 12 → send the value back so MODULE_CONFIG can be re-keyed
       (or use the IDENTITY_INSERT block below to force ID 12).
   ============================================================================ */

SET NOCOUNT ON;

/* 1) Insert the module if it isn't there yet.
   Known columns from general.php case 3: ID, Label, isActive. Add any extra
   NOT NULL columns your master_genappmodules has (icon/sort/etc.). */
IF NOT EXISTS (SELECT 1 FROM master_genappmodules WHERE Label = 'Finish Issue to Job Work')
    INSERT INTO master_genappmodules (Label, isActive) VALUES ('Finish Issue to Job Work', 1);

DECLARE @ModID INT = (SELECT TOP 1 ID FROM master_genappmodules WHERE Label = 'Finish Issue to Job Work');

/* 2) Map it to GroupID 51 (Lobson group) if not mapped.
   NOTE: Lobson = GroupID 51 (NOT 36 — 36 is the Jainar group used by Stock Report). */
IF NOT EXISTS (SELECT 1 FROM map_GenAppModule_Group WHERE GenAppModuleID = @ModID AND GroupID = 51)
    INSERT INTO map_GenAppModule_Group (GenAppModuleID, GroupID) VALUES (@ModID, 51);

/* 3) This is the ID that must match HomeScreen MODULE_CONFIG (expected 12). */
SELECT @ModID AS FinishIssueJobWorkModuleID;

/* ----------------------------------------------------------------------------
   OPTIONAL — force the module to ID 12 (only if the auto-assigned ID above is
   not 12 and ID 12 is free). Run instead of step 1:

   SET IDENTITY_INSERT master_genappmodules ON;
   INSERT INTO master_genappmodules (ID, Label, isActive) VALUES (12, 'Finish Issue to Job Work', 1);
   SET IDENTITY_INSERT master_genappmodules OFF;
   ---------------------------------------------------------------------------- */
