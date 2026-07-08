/* ============================================================================
   Stock Report — app stored procedures (general.php cases 50-53). ID-BASED.

   Dropdowns return { id, name }; their VALUE is the id. The app sends the ids,
   and every proc filters fab_t by the id (qualityid → design, designid → shade,
   and the ids → the report).

   Sourced from fab_t (NOT the mst_* masters) on purpose:
     • only IN-STOCK quality/design/shade appear → the report never comes back
       empty for a value the user could pick;
     • the ids come straight from fab_t, so the report filter always matches.

   Each lower proc REQUIRES its parent id — an empty parent returns nothing
   instantly instead of scanning the whole (expensive) fab_t view, which times out.

   Tenant context comes from @session via dbo.EXTRACT_OR (company/division/year).
   ============================================================================ */


CREATE OR ALTER PROCEDURE dbo.app_stockreport_quality
    @session varchar(max)
AS BEGIN
    SET NOCOUNT ON;
    DECLARE @C INT = TRY_CAST(dbo.EXTRACT_OR('company',  @session) AS INT),
            @D INT = TRY_CAST(dbo.EXTRACT_OR('division', @session) AS INT),
            @Y INT = TRY_CAST(dbo.EXTRACT_OR('year',     @session) AS INT);

    SELECT DISTINCT qualityid, quality
    FROM fab_t
    WHERE companyid = @C AND divisionid = @D AND yearcode = @Y
      AND ISNULL(quality, '') <> ''
    ORDER BY quality;
END
GO


CREATE OR ALTER PROCEDURE dbo.app_stockreport_design
    @Quality varchar(200) = '',   -- qualityid
    @session varchar(max)
AS BEGIN
    SET NOCOUNT ON;
    DECLARE @C INT = TRY_CAST(dbo.EXTRACT_OR('company',  @session) AS INT),
            @D INT = TRY_CAST(dbo.EXTRACT_OR('division', @session) AS INT),
            @Y INT = TRY_CAST(dbo.EXTRACT_OR('year',     @session) AS INT);

    SELECT DISTINCT designid, design
    FROM fab_t
    WHERE companyid = @C AND divisionid = @D AND yearcode = @Y
      AND ISNULL(design, '') <> ''
      AND @Quality <> '' AND qualityid = @Quality   -- empty → no rows instantly
    ORDER BY design;
END
GO


CREATE OR ALTER PROCEDURE dbo.app_stockreport_shade
    @Quality varchar(200) = '',   -- qualityid (optional)
    @Design  varchar(200) = '',   -- designid
    @session varchar(max)
AS BEGIN
    SET NOCOUNT ON;
    DECLARE @C INT = TRY_CAST(dbo.EXTRACT_OR('company',  @session) AS INT),
            @D INT = TRY_CAST(dbo.EXTRACT_OR('division', @session) AS INT),
            @Y INT = TRY_CAST(dbo.EXTRACT_OR('year',     @session) AS INT);

    SELECT DISTINCT shadeid, shade
    FROM fab_t
    WHERE companyid = @C AND divisionid = @D AND yearcode = @Y
      AND ISNULL(shade, '') <> ''
      AND @Design <> '' AND designid = @Design       -- empty → no rows instantly
      AND (@Quality = '' OR qualityid = @Quality)
    ORDER BY shade;
END
GO


CREATE OR ALTER PROCEDURE dbo.app_stockreport_data
    @Quality varchar(200) = '',   -- qualityid
    @Design  varchar(200) = '',   -- designid (optional)
    @Shade   varchar(200) = '',   -- shadeid  (optional)
    @session varchar(max)
AS BEGIN
    SET NOCOUNT ON;
    DECLARE @C INT = TRY_CAST(dbo.EXTRACT_OR('company',  @session) AS INT),
            @D INT = TRY_CAST(dbo.EXTRACT_OR('division', @session) AS INT),
            @Y INT = TRY_CAST(dbo.EXTRACT_OR('year',     @session) AS INT);

    SELECT grade, balpcs, balqty, barcode
    FROM fab_t
    WHERE companyid = @C AND divisionid = @D AND yearcode = @Y
      AND @Quality <> '' AND qualityid = @Quality    -- require a quality
      AND (@Design = '' OR designid = @Design)
      AND (@Shade  = '' OR shadeid  = @Shade)
    ORDER BY grade, barcode;
END
GO
