/* =============================================================================
   app_sc_save — return the rejection reason to the caller
   Target: Lobson tenant DB (161.248.37.145,4545).  RUN ON THAT SERVER, not
           through the LOBSON linked server (DDL over a linked server is messy).

   WHY
   ---
   The SP already works out why a save was refused:

       declare @success int = 1;
       declare @msg nvarchar(200) = 'Challan Saved Successfully';
       select top 1 @success = 0, @msg = 'Without Order Cannot Save'
       from ord_barscan where orno='no' and isnull(qty,0)>0 and userid=@userid;
       ...
       if @success = 1
       begin
           INSERT INTO fabout ...      -- skipped entirely when @success = 0
       end
       select entryno, ID from fabout where id=@new_id
       --select @success success, @msg msg      <-- commented out

   When @success = 0 nothing is created, @new_id stays NULL, and the final
   SELECT returns zero rows.  general.php then reports error=0 with an empty
   data array, so the app and the web module can only show a generic failure.
   @msg is computed and thrown away.

   NOTE: simply uncommenting that last line does NOT fix it.  general.php reads
   only $result['result_set'][0] — the FIRST result set.  On failure that is the
   empty entryno SELECT, so a second result set would never be seen.  The reason
   has to come back as the first result set instead, which is what this does:

       if @success = 1  select entryno, ID from fabout where id = @new_id
       else             select @success success, @msg msg

   On success the shape is unchanged (entryno, ID) — existing callers are not
   affected.  On failure data[0] becomes { success: 0, msg: '...' }, which both
   clients already display: the app reads result.msg, the web reads row.msg.

   HOW IT WORKS
   ------------
   The SP body is read from sys.sql_modules and patched in place, so the 9,890
   character body is never retyped — no transcription risk.  It aborts unless
   the anchor is found exactly once, and prints the change for review.

   BEFORE RUNNING: script out the current app_sc_save as a backup.  To roll back,
   re-apply that script.
   ============================================================================= */

USE Lobson;
GO
SET NOCOUNT ON;

DECLARE @def     nvarchar(max),
        @new     nvarchar(max),
        @anchor  nvarchar(200) = 'select entryno,ID from fabout where id=@new_id',
        @replace nvarchar(400) = 'if @success = 1
    select entryno,ID from fabout where id=@new_id
  else
    select @success success, @msg msg';

SELECT @def = m.definition
FROM sys.sql_modules m
JOIN sys.objects o ON o.object_id = m.object_id
WHERE o.name = 'app_sc_save';

IF @def IS NULL
BEGIN
    RAISERROR('app_sc_save not found in this database — are you on Lobson?', 16, 1);
    RETURN;
END

/* Guard 1: the anchor must appear exactly once. */
IF ((LEN(@def) - LEN(REPLACE(@def, @anchor, ''))) / LEN(@anchor)) <> 1
BEGIN
    RAISERROR('Anchor not found exactly once — SP has changed. Aborting.', 16, 1);
    RETURN;
END

/* Guard 2: refuse to run twice. */
IF CHARINDEX('select @success success, @msg msg', REPLACE(@def, '--select @success success, @msg msg', '')) > 0
BEGIN
    PRINT 'Already patched — app_sc_save already returns success/msg. Nothing to do.';
    RETURN;
END

SET @new = REPLACE(@def, @anchor, @replace);

/* CREATE -> ALTER (first occurrence is the header). */
SET @new = STUFF(@new, CHARINDEX('CREATE procedure', @new), LEN('CREATE procedure'), 'ALTER procedure');

BEGIN TRY
    EXEC sp_executesql @new;
    PRINT 'app_sc_save patched — it now returns { success, msg } when a save is refused.';
END TRY
BEGIN CATCH
    PRINT 'FAILED: ' + ERROR_MESSAGE();
    RAISERROR('app_sc_save was NOT changed.', 16, 1);
END CATCH
GO

/* Verify. Expect exactly one uncommented occurrence. */
SELECT CASE WHEN CHARINDEX('else' + CHAR(13) + CHAR(10) + '    select @success success', m.definition) > 0
              OR CHARINDEX('select @success success, @msg msg', REPLACE(m.definition, '--select @success success, @msg msg', '')) > 0
            THEN 'OK — reason is now returned'
            ELSE 'NOT patched' END AS status
FROM sys.sql_modules m
JOIN sys.objects o ON o.object_id = m.object_id
WHERE o.name = 'app_sc_save';
GO
