<?php
    require_once ('dbClass.php');
    // Read the raw POST input
    $input = file_get_contents('php://input');

    // Decode the JSON
    $data = json_decode($input, true); // `true` returns associative array

    // Access parameters
    $roleId = $data['roleId'] ?? null;
    $groupId = $data['group_id'] ?? null;

    $SPName = 'GroupRoleAccess';
    $data['params'] = ['@GROUPID','@ROLEID','@USERID','@CATEGORYID'];
    $sp['values'] = ["'".$groupId."'","'". $roleId."'","'".$_SESSION['user_id']."'","'".$_SESSION['Category']."'"];
    $result = db::getInstanceMaster()->db_sp_select($SPName, $data['params'], $sp['values']);

    $rows = $result['result_set'][0];


    // Collect all PageAccessIDs (Level1) from the SP result
    $pageAccessIDs = [];
    foreach ($rows as $row) {
        if (!empty($row['Level1'])) {
            $pageAccessIDs[] = intval($row['Level1']);
        }
    }

    // Append PDF report templates as child rows under their parent forms
    if (!empty($pageAccessIDs)) {
        $safeRoleId = intval($roleId);
        $idList = implode(',', $pageAccessIDs);

        $safeGroupId = intval($groupId);

        // Get ALL templates for forms in the tree, matching dropdown logic:
        // Path 1: kreport_pdf_templates.ReportID = kpageaccess.FormId (direct link)
        // Path 2: map_kreport_pdf_templates mapping table
        // Then apply group filter (same as pdf-report.php dropdown)

        // $tplSql = "SELECT kpt.ID AS TemplateID, kpt.TemplateName, kpa.ID AS PageAccessID
        //     FROM kreport_pdf_templates kpt
        //     INNER JOIN kpageaccess kpa ON kpt.ReportID = kpa.FormId
        //     WHERE kpa.ID IN ($idList)
        //     AND (
        //         kpt.ID NOT IN (SELECT PDFReportID FROM map_pdfreport_groups)
        //         OR kpt.ID IN (SELECT PDFReportID FROM map_pdfreport_groups WHERE GroupID = $safeGroupId)
        //     )
        //     UNION
        //     SELECT kpt.ID AS TemplateID, kpt.TemplateName, kpa.ID AS PageAccessID
        //     FROM kreport_pdf_templates kpt
        //     INNER JOIN map_kreport_pdf_templates mkpt ON kpt.ID = mkpt.TemplateId
        //     INNER JOIN kpageaccess kpa ON mkpt.formid = kpa.FormId
        //     WHERE kpa.ID IN ($idList)
        //     AND (
        //         kpt.ID NOT IN (SELECT PDFReportID FROM map_pdfreport_groups)
        //         OR kpt.ID IN (SELECT PDFReportID FROM map_pdfreport_groups WHERE GroupID = $safeGroupId)
        //     )
        //     ORDER BY TemplateName";

        $tplSql = "SELECT kpt.ID AS TemplateID, kpt.TemplateName, kpa.ID AS PageAccessID
            FROM kreport_pdf_templates kpt
            INNER JOIN kpageaccess kpa ON kpt.ReportID = kpa.FormId
            WHERE kpa.ID IN ($idList)
            AND kpt.ID NOT IN (SELECT TemplateId FROM map_kreport_pdf_templates)
            AND (
                kpt.ID NOT IN (SELECT PDFReportID FROM map_pdfreport_groups)
                OR kpt.ID IN (SELECT PDFReportID FROM map_pdfreport_groups WHERE GroupID = $safeGroupId)
            )
            UNION
            SELECT kpt.ID AS TemplateID, kpt.TemplateName, kpa.ID AS PageAccessID
            FROM kreport_pdf_templates kpt
            INNER JOIN map_kreport_pdf_templates mkpt ON kpt.ID = mkpt.TemplateId
            INNER JOIN kpageaccess kpa ON mkpt.formid = kpa.FormId
            WHERE kpa.ID IN ($idList)
            AND (
                kpt.ID NOT IN (SELECT PDFReportID FROM map_pdfreport_groups)
                OR kpt.ID IN (SELECT PDFReportID FROM map_pdfreport_groups WHERE GroupID = $safeGroupId)
            )
            ORDER BY TemplateName";

        $tplResult = db::getInstanceMaster()->db_select($tplSql);

        // Get which templates this role already has access to
        // $allowedTemplates = [];
        // $roleTplSql = "SELECT PDFReportID FROM map_pdfreport_roles WHERE RoleID = $safeRoleId";
        // $roleTplResult = db::getInstanceMaster()->db_select($roleTplSql);
        // if (!empty($roleTplResult['result_set'])) {
        //     foreach ($roleTplResult['result_set'] as $rt) {
        //         $allowedTemplates[] = intval($rt['PDFReportID']);
        //     }
        // }

        $allowedTemplates = [];
        if ($safeRoleId > 0) {
            $roleTplSql = "SELECT PDFReportID FROM map_pdfreport_roles WHERE RoleID = $safeRoleId";
            $roleTplResult = db::getInstanceMaster()->db_select($roleTplSql);
            if (!empty($roleTplResult['result_set'])) {
                foreach ($roleTplResult['result_set'] as $rt) {
                    $allowedTemplates[] = intval($rt['PDFReportID']);
                }
            }
        }
        
        if (!empty($tplResult['result_set'])) {
            foreach ($tplResult['result_set'] as $tpl) {
                $tplId = intval($tpl['TemplateID']);
                $hasAccess = in_array($tplId, $allowedTemplates);
                $rows[] = [
                    'Level1'          => 1000000 + $tplId,
                    'parent1'         => intval($tpl['PageAccessID']),
                    'displayname1'    => $tpl['TemplateName'],
                    'child_count'     => 0,
                    'AddBtn'          => 0,
                    'EditBtn'         => 0,
                    'DeleteBtn'       => 0,
                    'ListView'        => 0,
                    'OtherBtn'        => 0,
                    'EwayBillBtn'     => 0,
                    'EinvoiceBtn'     => 0,
                    'PdfReportBtn'    => 0,
                    'GridReportBtn'   => 0,
                    'TemplateAccess'  => $hasAccess ? 1 : 0,
                    'Level2'          => null,
                    'Level3'          => null,
                    'isTemplate'      => 1,
                    'TemplateID'      => $tplId
                ];
            }
        }
    }

    echo json_encode($rows);


?>
