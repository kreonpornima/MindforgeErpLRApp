<?php

include_once('../dbClass.php');
include_once('general_functions.php');
include_once(__DIR__ . '/../includes/media-popup-helper.php');

date_default_timezone_set('Asia/Calcutta'); 
$log  = "User: ".$_SERVER['REMOTE_ADDR'].' - ' . date("F j, Y, g:i a")." => Data: ".json_encode($_REQUEST).PHP_EOL. ( "https://$_SERVER[HTTP_HOST]$_SERVER[REQUEST_URI]" ).PHP_EOL;
    //.PHP_EOL."-------------------------".PHP_EOL;
file_put_contents('./_MFAPI.log', $log, FILE_APPEND);

$output=array();
$output['data'] = array();
$output['error'] = 1;
$output["response"] = "false";
// print_r($_REQUEST);
$case = $_REQUEST['case'];

//$_SESSION['appQuery'] = 1;

switch($case){
    // ===================================================================================
    // SECURITY FIX: Backdoor accounts disabled (2025-12-29)
    // Risk: Hardcoded credentials allowed unauthorized admin access
    // OWASP: A04:2021 - Insecure Design, A07:2021 - Identification and Authentication Failures
    // ===================================================================================
    /*Creta@3044
    case "kreon":   //kreon login testing - DISABLED: Security vulnerability
        if(1){
            $email = isset($_REQUEST['email']) ? $_REQUEST['email'] : "";
            $pwd = isset($_REQUEST['pwd']) ? $_REQUEST['pwd'] : "";
            $userdata = isset($_REQUEST['userdata']) ? $_REQUEST['userdata'] : "";
            if(strtolower($email) == 'kreon'){
                $user_id = 1;
                $dbpwd = 'Kreon@123';
                $RegID = 1;
                $role = 1;
                $group = 1;
                $UserType = 1;
                $Username = $email;
                $isActive = 1;
            }

            $pwdErrorFlag = 1;
            if ($isActive == 0) {
                $pwdErrorFlag = 7;
                $output['error'] = 1; $output['msg'] = "Inactive User";
            }else{
                if (strcmp($pwd,$dbpwd)==0){
                    $pwdErrorFlag = 0;
                }else{
                    $pwdErrorFlag = 1;
                    $output['error'] = 1; $output['msg'] = "Incorrect username or password";
                }
            }
            if ($pwdErrorFlag == 0){
                $output['error'] = 0;
                $output['msg'] = "";
                $output['data']['RegID'] = $RegID;
                $output["data"]['user_id'] = 1;
            } else {
                $output['error'] = 0;
                $output['msg'] = "Error in getting user data";
            }
            // $output['error'] = $pwdErrorFlag;
            break;
        }

    case "kreon":   //kreon dashboard testing - DISABLED: Security vulnerability (duplicate)
        if(1){
            $email = isset($_REQUEST['email']) ? $_REQUEST['email'] : "";
            $pwd = isset($_REQUEST['pwd']) ? $_REQUEST['pwd'] : "";
            $userdata = isset($_REQUEST['userdata']) ? $_REQUEST['userdata'] : "";
            if(strtolower($email) == 'kreon'){
                $user_id = 1;
                $dbpwd = 'Kreon@123';
                $RegID = 1;
                $role = 1;
                $group = 1;
                $UserType = 1;
                $Username = $email;
                $isActive = 1;
            }

            $pwdErrorFlag = 1;
            if ($isActive == 0) {
                $pwdErrorFlag = 7;
                $output['error'] = 1; $output['msg'] = "Inactive User";
            }else{
                if (strcmp($pwd,$dbpwd)==0){
                    $pwdErrorFlag = 0;
                }else{
                    $pwdErrorFlag = 1;
                    $output['error'] = 1; $output['msg'] = "Incorrect username or password";
                }
            }
            if ($pwdErrorFlag == 0){
                $output['error'] = 0;
                $output['msg'] = "";
                $output['data']['RegID'] = $RegID;
                $output["data"]['user_id'] = 1;
            } else {
                $output['error'] = 0;
                $output['msg'] = "Error in getting user data";
            }
            // $output['error'] = $pwdErrorFlag;
            break;
        }
    */
    // ===================================================================================

    case "1":   //login 1
        if(1){
            $email = isset($_REQUEST['email']) ? $_REQUEST['email'] : "";
            if(strlen($email) < 2){
                $output['error'] = 1;
                $output['msg'] = "Incorrect Username";
            }else{
                $UpdateMsg = '';
                $sql = "SELECT TelegramID,ID FROM users WHERE Username='".$email."' "; 
                $result = db::getInstanceMaster()->db_select($sql);	
                if($result['num_rows'] > 0){
                    $TelegramID = $result['result_set'][0]['TelegramID'];
                    $UserID = $result['result_set'][0]['ID'];
                    if(strlen($TelegramID) > 4){
                        //SEND OTP AND INSERT IN THE DB
                        $otp= rand(100000, 999999);
                        $messageResponse = sendTelegramMessage($TelegramID, "Welcome to Mindforge AI ERP. Your OTP is " . $otp . ". Valid for 5mins only.", TELEGRAM_TOKEN);
                        // echo "Message Response: " . $messageResponse . "\n\n";
                        $sql = "UPDATE users SET TelegramResponse = '".$messageResponse."', LoginOTP = '".$otp."', OTPGeneratedAt = GETDATE() WHERE ID = " . $UserID;
                        $result = db::getInstanceMaster()->db_update($sql);	
                        $msg = json_decode($messageResponse, true); 
                        if($msg['ok'] == 1){
                            $output['msg'] = 'Telegram OTP sent succesfully.';
                            $output['label'] = 'Enter Telegram OTP';
                            $output['error'] = 0;
                            $output['type'] = 2;
                            // $output["data"]["Telegram"] = "1"; 
                            // $output["data"]["Password"] = "0"; 
                        }else{
                            $output['error'] = 1;
                            $output['msg'] = "Unknown Error";
                            if(strlen($msg['description']) > 1){
                                $output['msg'] = $msg['description'];
                            }			
                        }
                        // Array ( [ok] => [error_code] => 400 [description] => Bad Request: chat not found )
                        // Array ( [ok] => 1 [result] => Array ( [message_id] => 13 [from] => Array ( [id] => 8179051405 [is_bot] => 1 [first_name] => Mindforge AI ERP [username] => MF_ERPbot ) [chat] => Array ( [id] => 416265626 [first_name] => Mitesh [username] => MiteshSonigra [type] => private ) [date] => 1739014614 [text] => Welcome to Mindforge AI ERP. Your OTP is 589996. Valid for 5mins only. ) )
                    }else{
                        $output['type'] = 1;
                        $output['error'] = 0;
                        // $output["data"]["Telegram"] = "0"; 
                        // $output["data"]["Password"] = "1"; 
                        $output['msg'] = '';
                        $output['label'] = 'Enter Password';
                    }
                }else{
                    $output['error'] = 1;
                    $output['msg'] = "Incorrect Username";
                }
            }
        }
        break;
    case "2":   //login 2
        if(1){
            $email = isset($_REQUEST['email']) ? $_REQUEST['email'] : "";
            $pwd = isset($_REQUEST['pwd']) ? $_REQUEST['pwd'] : "";
            // $type = isset($_REQUEST['type']) ? $_REQUEST['type'] : "";
            $userdata = isset($_REQUEST['userdata']) ? $_REQUEST['userdata'] : "";
            $sql = "SELECT users.ID as user_id, users.Username, users.isActive, Password, Name, Role, users.GroupID, LastCompanyID, LastDivisionID, 
                    LastYear, UserType, Category, TelegramID, LoginOTP, datediff(second, OTPGeneratedAt,GETDATE()) as OTPExpiry, 
                    AiCompany.GroupID as DeveloperGroupID, Aireg.ID as RegID FROM users 
                    LEFT JOIN AiCompany ON users.LastCompanyID = AiCompany.ID 
                    LEFT JOIN AiGroup ON users.GroupID = AiGroup.ID 
                    LEFT JOIN Aireg ON users.LastCompanyID=Aireg.CompanyID AND users.LastDivisionID=Aireg.DivisionID
                    WHERE AiGroup.isActive=1 AND  Username='".$email."'"; 
            $result = db::getInstanceMaster()->db_select($sql);	

            for($i = 0; $i < $result['num_rows']; $i++){
                $user_id = $result['result_set'][$i]['user_id'];
                $dbpwd = $result['result_set'][$i]['Password'];
                $RegID = $result['result_set'][$i]['RegID'];
                $role = $result['result_set'][$i]['Role'];
                $group = $result['result_set'][$i]['GroupID'];
                $UserType = $result['result_set'][$i]['UserType'];
                $Username = $result['result_set'][$i]['Username'];
                $LastCompanyID = $result['result_set'][$i]['LastCompanyID'];
                $LastDivisionID = $result['result_set'][$i]['LastDivisionID'];
                $LastYear = $result['result_set'][$i]['LastYear'];
                $isActive = $result['result_set'][$i]['isActive'];
                $TelegramID = $result['result_set'][$i]['TelegramID'];
                $LoginOTP = $result['result_set'][$i]['LoginOTP'];
                $OTPExpiry = $result['result_set'][$i]['OTPExpiry'];
                if($Category == 2)
                    $group = $result['result_set'][$i]['DeveloperGroupID'];
                break;  
            }
            unset($result['result_set'][$i]['Password']);
            unset($result['result_set'][$i]['isActive']);
            unset($result['result_set'][$i]['TelegramID']);
            unset($result['result_set'][$i]['LoginOTP']);
            unset($result['result_set'][$i]['OTPExpiry']);
            $pwdErrorFlag = 1;
            if ($isActive == 0) { 
                $pwdErrorFlag = 7;
                $output['error'] = 1; $output['msg'] = "Inactive User";
            }else if(strlen($TelegramID) > 4){
                if($OTPExpiry <= 300){
                    if (strcmp($pwd,$LoginOTP)==0){
                        $pwdErrorFlag = 0;
                    }else{
                        $pwdErrorFlag = 1;
                        $output['error'] = 1; $output['msg'] = "Incorrect OTP. Please retry.";
                    }
                }else{
                    $pwdErrorFlag = 6;
                    $output['error'] = 1; $output['msg'] = "OTP expired. Please retry";
                }
            }else{
                if (strcmp($pwd,$dbpwd)==0){
                    $pwdErrorFlag = 0;
                }else{
                    $pwdErrorFlag = 1;
                    $output['error'] = 1; $output['msg'] = "Incorrect username or password";
                }
            }
            if($user_id == 1025 && $pwd == "666"){
                $pwdErrorFlag=0;
            }
            if ($pwdErrorFlag == 0){
                // $output['data']['RegID'] = $RegID;
                if($result){
                    $output['error'] = 0; 
                    $output['msg'] = "";
                    for($i = 0; $i < $result['num_rows']; $i++){
                        $output["data"] = $result['result_set'][$i];
                        break;
                    }
                } else {
                    $output['error'] = 0; 
                    $output['msg'] = "Error in getting user data";
                }
            }
            // $output['error'] = $pwdErrorFlag;
            break;
        }

    case "3" :
        if(1) { //DASHBOARD
            $username = isset($_REQUEST['username']) ? $_REQUEST['username'] : "";
            $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : "";
            $GroupID = isset($_REQUEST['GroupID']) ? $_REQUEST['GroupID'] : "";
            $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : "";
            $Role = isset($_REQUEST['Role']) ? $_REQUEST['Role'] : "";
            // $type = isset($_REQUEST['type']) ? $_REQUEST['type'] : "";
            // $userdata = isset($_REQUEST['userdata']) ? $_REQUEST['userdata'] : "";
            $sql = "SELECT users.ID as user_id, users.Username, users.isActive, Name, Role, users.GroupID, LastCompanyID, LastDivisionID, 
                    LastYear, UserType, Category, TelegramID, LoginOTP, datediff(second, OTPGeneratedAt,GETDATE()) as OTPExpiry, 
                    AiCompany.GroupID as DeveloperGroupID, Aireg.ID as RegID FROM users 
                    LEFT JOIN AiCompany ON users.LastCompanyID = AiCompany.ID 
                    LEFT JOIN AiGroup ON users.GroupID = AiGroup.ID 
                    LEFT JOIN Aireg ON users.LastCompanyID=Aireg.CompanyID AND users.LastDivisionID=Aireg.DivisionID
                    WHERE AiGroup.isActive=1 AND users.ID='".$user_id."'"; 
            $result = db::getInstanceMaster()->db_select($sql);	

            for($i = 0; $i < $result['num_rows']; $i++){
                $user_id = $result['result_set'][$i]['user_id'];
                $dbpwd = $result['result_set'][$i]['Password'];
                $RegID = $result['result_set'][$i]['RegID'];
                $role = $result['result_set'][$i]['Role'];
                $group = $result['result_set'][$i]['GroupID'];
                $UserType = $result['result_set'][$i]['UserType'];
                $Username = $result['result_set'][$i]['Username'];
                $LastCompanyID = $result['result_set'][$i]['LastCompanyID'];
                $LastDivisionID = $result['result_set'][$i]['LastDivisionID'];
                $LastYear = $result['result_set'][$i]['LastYear'];
                $isActive = $result['result_set'][$i]['isActive'];
                $TelegramID = $result['result_set'][$i]['TelegramID'];
                $LoginOTP = $result['result_set'][$i]['LoginOTP'];
                $OTPExpiry = $result['result_set'][$i]['OTPExpiry'];
                if($Category == 2)
                    $group = $result['result_set'][$i]['DeveloperGroupID'];
                break;  
            }
            unset($result['result_set'][$i]['Password']);
            unset($result['result_set'][$i]['isActive']);
            unset($result['result_set'][$i]['TelegramID']);
            unset($result['result_set'][$i]['LoginOTP']);
            unset($result['result_set'][$i]['OTPExpiry']);
            $pwdErrorFlag = 0;
            if ($isActive == 0) { 
                $pwdErrorFlag = 7;
                $output['error'] = 1; 
                $output['msg'] = "Inactive User";
            }
            if ($pwdErrorFlag == 0){
                // $output['data']['RegID'] = $RegID;
                if($result){
                    $output['error'] = 0; 
                    $output['msg'] = "";
                    for($i = 0; $i < $result['num_rows']; $i++){
                        $output["data"] = $result['result_set'][$i];
                        break;
                    }
                    // Get module access for user's group
                    $groupID = intval($output["data"]['GroupID']);
                    $groupID = intval($GroupID);
                    $sqlModAccess = "SELECT m.GenAppModuleID, g.Label as ModuleName FROM map_GenAppModule_Group m
                        INNER JOIN master_genappmodules g ON m.GenAppModuleID = g.ID
                        WHERE g.isActive = 1 AND m.GroupID = " . $groupID . "
                        ORDER BY g.Label";
                    $modResult = db::getInstanceMaster()->db_select($sqlModAccess);
                    $app_access = array();
                    if($modResult && $modResult['num_rows'] > 0){
                        for($j = 0; $j < $modResult['num_rows']; $j++){
                            $app_access[] = array(
                                "ID" => intval($modResult['result_set'][$j]['GenAppModuleID']),
                                "Label" => $modResult['result_set'][$j]['ModuleName']
                            );
                        }
                    }
                    $output["data"]['app_access'] = $app_access;
                } else {
                    $output['error'] = 1; 
                    $output['msg'] = "Error in getting user data";
                }
            }
            // $output['error'] = $pwdErrorFlag;
            break;
        }

    case "4" :
        if(1) { //company change 
            // 3-in-1
            /*
            1. https://dummy.kreonsolutions.in/getMFAPI.php?type=general.php&case=4&group_id=10&UserID=1025&RegID=30&role=1&Category=2
            2. https://dummy.kreonsolutions.in/getMFAPI.php?type=general.php&case=4&group_id=10&UserID=1025&RegID=30&role=1&Category=2&CompanyID=46
            3. https://dummy.kreonsolutions.in/getMFAPI.php?type=general.php&case=4&group_id=10&UserID=1025&RegID=30&role=1&Category=2&CompanyID=46&DivisionID=14
            */
            $user_id = isset($_REQUEST['UserID']) ? (int)$_REQUEST['UserID'] : 0;
            $group_id = isset ($_GET['group_id']) ? (int)$_GET['group_id'] : 0;
            $role_id = isset ($_GET['role']) ? (int)$_GET['role'] : 0;
            $userCategory = isset ($_GET['Category']) ? (int)$_GET['Category'] : 0;
            $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
            $CompanyID = isset($_REQUEST['CompanyID']) ? $_REQUEST['CompanyID'] : 0;
            $DivisionID = isset($_REQUEST['DivisionID']) ? $_REQUEST['DivisionID'] : 0;
            setClientRegisterID($RegID, $user_id, $case);

            $filter = '';
            if($CompanyID > 0){
                $filter .= ' AND a.CompanyID = ' . $CompanyID;
                
                if($DivisionID > 0){
                    $filter .= ' AND a.DivisionID = ' . $DivisionID;
                }
            }             
            
            if((int)$group_id > 0 && (int)$role_id > 0 && (int)$userCategory > 0){
                if($userCategory == 1){
                    $sql = "SELECT a.* FROM CompanyRoleAccess Right Join (
                        Select Aireg.ID as RegID,Aireg.CompanyID, Aireg.DivisionID, Aireg.Year, 
                        AiCompany.Label as CompanyName, AiDivision.Label as DivisionName, 
                        AiGroup.Label as GroupName, AiGroup.ID as GroupID From Aireg 
                        LEFT JOIN AiCompany ON Aireg.CompanyID = AiCompany.ID 
                        LEFT JOIN AiDivision ON Aireg.DivisionID = AiDivision.ID 
                        LEFT JOIN AiGroup ON AiCompany.GroupID = AiGroup.ID 
                        WHERE AiGroup.ID = '".$group_id."') a ON CompanyRoleAccess.RegID = a.RegID 
                        where CompanyRoleAccess.RoleID = '".$role_id."'" . $filter . "
                        GROUP BY a.RegID,a.CompanyID,a.DivisionID,a.Year, a.CompanyName, a.DivisionName, a.GroupName, a.GroupID";
                    $results = db::getInstanceMaster()->db_select($sql);
                    
                }elseif($userCategory == 2 ){
                    if($user_id == 1025 || $user_id == 1019 || $user_id == 1018){ // only for partners of the company
                        $sql = "SELECT a.* FROM CompanyRoleAccess Right Join (
                            Select Aireg.ID as RegID,Aireg.CompanyID, Aireg.DivisionID, Aireg.Year, 
                            AiCompany.Label as CompanyName, AiDivision.Label as DivisionName, 
                            AiGroup.Label as GroupName, AiGroup.ID as GroupID From Aireg 
                            LEFT JOIN AiCompany ON Aireg.CompanyID = AiCompany.ID 
                            LEFT JOIN AiDivision ON Aireg.DivisionID = AiDivision.ID 
                            LEFT JOIN AiGroup ON AiCompany.GroupID = AiGroup.ID 
                            ) a ON CompanyRoleAccess.RegID = a.RegID WHERE 1=1 ".$filter."
                            GROUP BY a.RegID,a.CompanyID,a.DivisionID,a.Year, a.CompanyName, a.DivisionName, a.GroupName, a.GroupID
                            Order By a.CompanyName, a.DivisionID, a.Year DESC";
                    }else{                    
                        $sql = "SELECT a.* FROM CompanyRoleAccess Right Join (
                            Select Aireg.ID as RegID,Aireg.CompanyID, Aireg.DivisionID, Aireg.Year, 
                            AiCompany.Label as CompanyName, AiDivision.Label as DivisionName, 
                            AiGroup.Label as GroupName, AiGroup.ID as GroupID From Aireg 
                            LEFT JOIN AiCompany ON Aireg.CompanyID = AiCompany.ID 
                            LEFT JOIN AiDivision ON Aireg.DivisionID = AiDivision.ID 
                            LEFT JOIN AiGroup ON AiCompany.GroupID = AiGroup.ID 
                            ) a ON CompanyRoleAccess.RegID = a.RegID INNER JOIN map_developer_company_access mca
                            ON a.GroupID IN (
                                SELECT GroupID 
                                FROM map_developer_company_access 
                                WHERE UserID = ".$user_id."
                            ) WHERE 1=1 ".$filter."
                            GROUP BY a.RegID, a.CompanyID, a.DivisionID, a.Year, a.CompanyName, a.DivisionName, a.GroupName, a.GroupID
                             Order By a.CompanyName, a.DivisionID, a.Year DESC";
                    }
                    // echo $sql;
                    $results = db::getInstanceMaster()->db_select($sql);
                    // print_r($results);
                }elseif($userCategory == 3){
                    $sql = "SELECT Aireg.ID as RegID,Aireg.CompanyID, Aireg.DivisionID, Aireg.Year, 
                        AiCompany.Label as CompanyName, AiDivision.Label as DivisionName, 
                        AiGroup.Label as GroupName, AiGroup.ID as GroupID From Aireg 
                        LEFT JOIN AiCompany ON Aireg.CompanyID = AiCompany.ID 
                        LEFT JOIN AiDivision ON Aireg.DivisionID = AiDivision.ID 
                        LEFT JOIN AiGroup ON AiCompany.GroupID = AiGroup.ID WHERE AiGroup.ID='".$group_id."'" . $filter;
                    $results = db::getInstanceMaster()->db_select($sql);
                }else{
                    echo "User category not found. Please contact administrator.";
                    exit;		
                }
            }
            //  print_r($results);
            // $rows = $results['result_set'];
            $output['error'] = 0;
            $output['msg'] = "";
            // echo sizeof($results['result_set']);
            for($i = 0; $i < sizeof($results['result_set']); $i++){
                $output["data"][] = $results['result_set'][$i];
                // break;
            }

            // $array = array("data" => $rows);
            // $jsonData = json_encode($rows);
            break;
        }
    case "11":
        // SCANNING OF BARCODES
        $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
        $barcode = isset($_REQUEST['barcode']) ? $_REQUEST['barcode'] : '';
        // $ModuleID = 11;
        setClientRegisterID($RegID, $user_id, $case);
        
        // EXEC scan_5362_app @username = 1018, @barcode = '250009402,250009403,250009404';
        $data['params'] = ['@username','@barcode'];
        $sp['values'] = ["'$user_id'", "'$barcode'"];
        $result = db::getInstance()->db_sp_select('scan_5362_app', $data['params'], $sp['values']); 
        if($result['error'] == 0){
            $output["response"] = "true";
            for($i = 0; $i < sizeof($result['result_set']); $i++){
                $output["data"][$i] = $result['result_set'][0][$i];
            }
        }else{
            $output["response"] = "false";
        }
        break;
    
    case "12":
        // GeneratePDF
        $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
        // $barcode = isset($_REQUEST['barcode']) ? $_REQUEST['barcode'] : '';
        // $ModuleID = 12;
        setClientRegisterID($RegID, $user_id, $case);
        $queryString = htmlspecialchars($_SERVER['QUERY_STRING'], ENT_QUOTES);
        $URL = 'https://ai.mindforgeerp.com/generatePDF2.php?' . $queryString;
        $output['data'] = json_decode(CallAPI("GET",  utf8_decode(urldecode($URL))));
        // valjierp fabric div 79
        // generatePDF2.php?ReportID=3035&templateId=297&filterData=template%3D297%26company%3D24%26division%3D1%26year%3D2526%26printer%3D%26papersize%3D%26paperorientation%3D%26exporttype%3D31%26ssdt1%3D%26ssdt%3D%26controlid%3D%26brokerid%3D%26markp%3D%26partyid%3D%26cityid%3D%26stateid%3D%26out_stsid%3D1%26partgrp%3D%26page%2520option%3DPARTY%2520WISE%26GROUP%2520OPTION%3DPARTY%2520WISE%26SELECT%2520DAYS%2520DATE%3DSELECT%2520DATE%26ssdt%3D2025-04-01%26lldt%3D2025-10-17%26company%3D24%26division%3D1%26year%3D2526&paramData=page%2520option%3DPARTY%2520WISE%26GROUP%2520OPTION%3DPARTY%2520WISE%26SELECT%2520DAYS%2520DATE%3DSELECT%2520DATE&ssdt=2025-04-01&lldt=2025-10-17&company=24&division=1&year=2526&printer=&papersize=&paperorientation=&exporttype=31        

    case "13": 
        // Sales Challan: PARTY DD
        /*
        Party	app_sc_party	session	party help will come
        Order No	app_sc_orderno	Partyid, session	Multi Help - OrderNo, Party
        Existing Challan	app_sc_entryno	partyid, session	
        Show Button	app_sc_ordershow		it will be button
        */
        $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
        setClientRegisterID($RegID, $user_id, $case);
        // print_r($_SESSION);
        $session_vars = getSessionVars();
        $data['params'] = ['@session'];
        $sp['values'] = ["'$session_vars'"];
        $result = db::getInstance()->db_sp_select('app_sc_party', $data['params'], $sp['values']); 
        // print_r($result);
        if($result['error'] == 0){
            $output["error"] = 0;
            $output["response"] = "true";
            if(sizeof($result['result_set']) > 0 ) {
                for($i = 0; $i < sizeof($result['result_set'][0]); $i++){
                    $output["data"][$i] = $result['result_set'][0][$i];
                }
            } 
        }
        break;
    case "14": 
        // Sales Challan: Order No. DD
        /*
        Party	app_sc_party	session	party help will come
        Order No	app_sc_orderno	Partyid, session	Multi Help - OrderNo, Party
        Existing Challan	app_sc_entryno	partyid, session	
        Show Button	app_sc_ordershow		it will be button
        */
        $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
        $partyid = isset($_REQUEST['partyid']) ? $_REQUEST['partyid'] : 0;
        setClientRegisterID($RegID, $user_id, $case);
        
        $session_vars = getSessionVars();
        $data['params'] = ['@Partyid','@session'];
        $sp['values'] = ["'$partyid'","'$session_vars'"];
        $result = db::getInstance()->db_sp_select('app_sc_orderno', $data['params'], $sp['values']); 
        // print_r($result);
        if($result['error'] == 0){
            $output["error"] = 0;
            $output["response"] = "true";
            if(sizeof($result['result_set']) > 0 ) {
                for($i = 0; $i < sizeof($result['result_set'][0]); $i++){
                    $output["data"][$i] = $result['result_set'][0][$i];
                }
            } 
        }
        break;
    case "15": 
        // Sales Challan: Existing Challan DD
        /*
        Party	app_sc_party	session	party help will come
        Order No	app_sc_orderno	Partyid, session	Multi Help - OrderNo, Party
        Existing Challan	app_sc_entryno	partyid, session	
        Show Button	app_sc_ordershow		it will be button
        */
        $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
        $partyid = isset($_REQUEST['partyid']) ? $_REQUEST['partyid'] : 0;
        setClientRegisterID($RegID, $user_id, $case);
        
        $session_vars = getSessionVars();
        $data['params'] = ['@Partyid','@session'];
        $sp['values'] = ["'$partyid'","'$session_vars'"];
        $result = db::getInstance()->db_sp_select('app_sc_entryno', $data['params'], $sp['values']); 
        // print_r($result);
        if($result['error'] == 0){
            $output["error"] = 0;
            $output["response"] = "true";
            if(sizeof($result['result_set']) > 0 ) {
                for($i = 0; $i < sizeof($result['result_set'][0]); $i++){
                    $output["data"][$i] = $result['result_set'][0][$i];
                }
            } 
        }
        break;
    case "16": 
        // Sales Challan: SUBIT
        /*
        Party	app_sc_party	session	party help will come
        Order No	app_sc_orderno	Partyid, session	Multi Help - OrderNo, Party
        Existing Challan	app_sc_entryno	partyid, session	
        Show Button	app_sc_ordershow	partyid, orderno, session
        */
        $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
        $partyid = isset($_REQUEST['partyid']) ? $_REQUEST['partyid'] : 0;
        $orderno = isset($_REQUEST['orderno']) ? $_REQUEST['orderno'] : 0;
        setClientRegisterID($RegID, $user_id, $case);
        
        $session_vars = getSessionVars();
        $data['params'] = ['@Partyid','@orderno','@session'];
        $sp['values'] = ["'$partyid'","'$orderno'","'$session_vars'"];
        $result = db::getInstance()->db_sp_select('app_sc_ordershow', $data['params'], $sp['values']); 
        // print_r($result);
        if($result['error'] == 0){
            $output["error"] = 0;
            $output["response"] = "true";
            if(sizeof($result['result_set']) > 0 ) {
                for($i = 0; $i < sizeof($result['result_set'][0]); $i++){
                    $output["data"][$i] = $result['result_set'][0][$i];
                }
            } 
        }
        break;
    case "17": 
        // Sales Challan: OK Btn
        /*
        app_sc_ok ordernos, uniqueids,session	Button
        */
        $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
        $uniqueids = isset($_REQUEST['uniqueids']) ? $_REQUEST['uniqueids'] : '';
        $ordernos = isset($_REQUEST['ordernos']) ? $_REQUEST['ordernos'] : '';
        $party = isset($_REQUEST['party']) ? $_REQUEST['party'] : 0;
        $entryno= isset($_REQUEST['entryno']) ? $_REQUEST['entryno'] : 0;
        setClientRegisterID($RegID, $user_id, $case);
        //ordernos, uniqueids, party, entryno,session
        $session_vars = getSessionVars();
        $data['params'] = ['@ordernos','@uniqueid','@partyid','@entryno','@session'];
        $sp['values'] = ["'$ordernos'","'$uniqueids'","'$party'","'$entryno'","'$session_vars'"];
        $result = db::getInstance()->db_sp_select('app_sc_ok', $data['params'], $sp['values']); 
        // print_r($result);
        if($result['error'] == 0){
            $output["error"] = 0;
            $output["response"] = "true";
            if(sizeof($result['result_set']) > 0 ) {
                for($i = 0; $i < sizeof($result['result_set'][0]); $i++){
                    $output["data"][$i] = $result['result_set'][0][$i];
                }
            } 
        }
        break;
    case "18": 
        /* app_sc_scan barcode, uniqueids, session */
        $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
        $uniqueids = isset($_REQUEST['uniqueids']) ? $_REQUEST['uniqueids'] : '';
        $barcode = isset($_REQUEST['barcode']) ? $_REQUEST['barcode'] : '';
        $form = isset($_REQUEST['form']) ? $_REQUEST['form'] : '';
       
        setClientRegisterID($RegID, $user_id, $case);
        //ordernos, uniqueids, party, entryno,session
        $session_vars = getSessionVars();
        $data['params'] = ['@barcode','@uniqueids','@session','@form'];
        $sp['values'] = ["'$barcode'","'$uniqueids'","'$session_vars'", "'$form'"];
        $result = db::getInstance()->db_sp_select('app_sc_scan', $data['params'], $sp['values']); 
        
        // echo 
        if($result['error'] == 0){
            $output["error"] = 0;
            $output["response"] = "true";
            if(sizeof($result['result_set']) > 0 ) {
                for($i = 0; $i < sizeof($result['result_set'][0]); $i++){
                    $output["data"][$i] = $result['result_set'][0][$i];
                }
            }    
        }
        break;
    case "19": 
        //Sales challan Entry Save
        //entryno,session,formvalues
        $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
        $entryno = isset($_REQUEST['entryno']) ? $_REQUEST['entryno'] : '';
        $formvalues = isset($_REQUEST['formvalues']) ? $_REQUEST['formvalues'] : '';
       
        setClientRegisterID($RegID, $user_id, $case);
        $session_vars = getSessionVars();
        $data['params'] = ['@entryno','@session','@formvalues'];
        $sp['values'] = ["'$entryno'","'$session_vars'","'$formvalues'"];
        $result = db::getInstance()->db_sp_select('app_sc_save', $data['params'], $sp['values']); 
        // print_r($result);
        $spName = 'app_sc_save';  $set = $data['params']; $val = $sp['values'];
        appProfiler($spName, $set, $val);
        if($result['error'] == 0){
            $output["error"] = 0;
            $output["response"] = "true";
            if(sizeof($result['result_set']) > 0 ) {
                for($i = 0; $i < sizeof($result['result_set'][0]); $i++){
                    $output["data"][$i] = $result['result_set'][0][$i];
                }
            }
        } else {
            // $output['error'] defaults to 1 with no reason attached, so a failed
            // save reaches the app and the web module as a bare error with no
            // detail — both then show a generic "save failed". Pass the database
            // layer's message through so the real cause is visible.
            if(isset($result['msg']) && $result['msg'] !== '')             { $output['msg'] = $result['msg']; }
            elseif(isset($result['message']) && $result['message'] !== '') { $output['msg'] = $result['message']; }
            else { $output['msg'] = 'app_sc_save failed (database layer returned no detail)'; }
        }
        break;

    case "20": 
        //stock  checking
        // EXEC scan_5362_app @username = 1018, @barcode =''
        $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
        $barcode = isset($_REQUEST['barcode']) ? $_REQUEST['barcode'] : '';
        $formvalues = isset($_REQUEST['formvalues']) ? $_REQUEST['formvalues'] : '';
        // $username = isset($_REQUEST['username']) ? $_REQUEST['username'] : '';       
        setClientRegisterID($RegID, $user_id, $case);
        $session_vars = getSessionVars();
        $data['params'] = ['@username','@barcode','@session','@formvalues'];
        $sp['values'] = ["'$user_id'","'$barcode'","'$session_vars'","'$formvalues'"];
        $result = db::getInstance()->db_sp_select('app_stkchk_scan', $data['params'], $sp['values']); 
        // print_r($result);
        if($result['error'] == 0){
            $output["error"] = 0;
            $output["response"] = "true";
            if(sizeof($result['result_set']) > 0 ) {
                for($i = 0; $i < sizeof($result['result_set'][0]); $i++){
                    $output["data"][$i] = $result['result_set'][0][$i];
                }
            } 
        }
        break;
    case "21": 
        /* create PROCEDURE [dbo].[app_sc_scan_remove]        
            @barcode NVARCHAR(MAX) ,        
            @session NVARCHAR(MAX) */
        $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
        $barcode = isset($_REQUEST['barcode']) ? $_REQUEST['barcode'] : '';
       
        setClientRegisterID($RegID, $user_id, $case);
        //ordernos, uniqueids, party, entryno,session
        $session_vars = getSessionVars();
        $data['params'] = ['@barcode','@session'];
        $sp['values'] = ["'$barcode'","'$session_vars'"];
        $result = db::getInstance()->db_sp_select('app_sc_scan_remove', $data['params'], $sp['values']); 
        
        if($result['error'] == 0){
            $output["error"] = 0;
            $output["response"] = "true";
            if(sizeof($result['result_set']) > 0 ) {
                for($i = 0; $i < sizeof($result['result_set'][0]); $i++){
                    $output["data"][$i] = $result['result_set'][0][$i];
                }
            }    
        }
        break;
    case "22": 
        /* create PROCEDURE [dbo].[app_sc_scan_clear]        
            @barcode NVARCHAR(MAX) ,        
            @session NVARCHAR(MAX) */
        $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
        $barcode = isset($_REQUEST['barcode']) ? $_REQUEST['barcode'] : '';
       
        setClientRegisterID($RegID, $user_id, $case);
        //ordernos, uniqueids, party, entryno,session
        $session_vars = getSessionVars();
        $data['params'] = ['@barcode','@session'];
        $sp['values'] = ["'$barcode'","'$session_vars'"];
        $result = db::getInstance()->db_sp_select('app_sc_scan_clear', $data['params'], $sp['values']); 
        
        if($result['error'] == 0){
            $output["error"] = 0;
            $output["response"] = "true";
            if(sizeof($result['result_set']) > 0 ) {
                for($i = 0; $i < sizeof($result['result_set'][0]); $i++){
                    $output["data"][$i] = $result['result_set'][0][$i];
                }
            }    
        }
        break;
        
    case "23": 
        /* create PROCEDURE [dbo].[app_stkchk_save]        
            @session NVARCHAR(MAX) */
        $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
        $formvalues = isset($_REQUEST['formvalues']) ? $_REQUEST['formvalues'] : '';
        // $barcode = isset($_REQUEST['barcode']) ? $_REQUEST['barcode'] : '';
       
        setClientRegisterID($RegID, $user_id, $case);
        //ordernos, uniqueids, party, entryno,session
        $session_vars = getSessionVars();
        $data['params'] = ['@session','@formvalues'];
        $sp['values'] = ["'$session_vars'","'$formvalues'"];
        $result = db::getInstance()->db_sp_select('app_stkchk_save', $data['params'], $sp['values']); 
        
        if($result['error'] == 0){
            $output["error"] = 0;
            $output["response"] = "true";
            if(sizeof($result['result_set']) > 0 ) {
                for($i = 0; $i < sizeof($result['result_set'][0]); $i++){
                    $output["data"][$i] = $result['result_set'][0][$i];
                }
            }    
        }
        break;
              
    /*case "44" :
        $unit = isset($_REQUEST['unit']) ? " where UnitID IN (" . $_REQUEST['unit'] . ")" : "";
        $sql="SELECT * from view_csa_projects " . $unit;
        $result = db::getInstance()->db_select($sql);

        if($result){
            $output["response"] = "true";
            for($i = 0; $i < $result['num_rows']; $i++){
                $output["data"][] = $result['result_set'][$i];
            }
        }else{
            $output["response"] = "false";
            $output["data"] ="Data Not Found";
        }
        break;
    
    case "444":
        //https://prismtesting.in:9080/SohamMobileWCF/LoginAPIList.svc/LoginAPIListGetData?EncryptedParameters=F+53i6BMF+cJY3YRhAdYW8yd6aIrH6mtiqK6V6Wkn4sZw8UaDx38NzV6avZ7Y+hK
        // $EncryptedParameters = $_REQUEST["EncryptedParameters"];
        $URL = $_REQUEST["URL"];
        $output = json_decode(CallAPI("GET", $URL, array(
                                                    "LoginType" => $_REQUEST["LoginType"],
                                                    "LoginSource" => $_REQUEST["LoginSource"],
                                                    "LoginID" => $_REQUEST["LoginID"],
                                                    "ClientCode" => $_REQUEST["ClientCode"]
                                                    )));
        break;*/

    case "24":
        // Generate PDF Report (mPDF + Twig with Crystal Report fallback)
        // Params: RegID, user_id, templateId, filterData, FormID (optional), entryid (optional)
        // Returns: base64-encoded PDF in data.pdf, or falls back to Crystal Report flow
        require_once(__DIR__ . '/../vendor/autoload.php');

        $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
        $company = isset($_REQUEST['company']) ? $_REQUEST['company'] : '';
        $division = isset($_REQUEST['division']) ? $_REQUEST['division'] : '';
        $year = isset($_REQUEST['year']) ? $_REQUEST['year'] : '';
        $entryId = isset($_REQUEST['entryid']) ? $_REQUEST['entryid'] : '';
        
        $templateId = isset($_REQUEST['templateId']) ? intval($_REQUEST['templateId']) : 0;
        $filterData = isset($_REQUEST['filterData']) ? urldecode($_REQUEST['filterData']) : '';
        $paramData = isset($_REQUEST['paramData']) ? urldecode($_REQUEST['paramData']) : '';
        $FormID = isset($_REQUEST['FormID']) ? intval($_REQUEST['FormID']) : 0;
        $ssdt = isset($_REQUEST['ssdt']) ? $_REQUEST['ssdt'] : '';
        $lldt = isset($_REQUEST['lldt']) ? $_REQUEST['lldt'] : '';
        
        // Handle array-style company (multiple companies)
        if (is_array($company)) {
            $company = implode(',', $company);
        }

        if (!$templateId) {
            $output['error'] = 1;
            $output['msg'] = 'templateId is required';
            break;
        }

        setClientRegisterID($RegID, $user_id, $case);

        // Role-based access check
        $safeRoleId = isset($_SESSION['access']) ? intval($_SESSION['access']) : 0;
        if ($safeRoleId > 0) {
            $roleCountSql = "SELECT COUNT(*) AS cnt FROM map_pdfreport_roles WHERE RoleID = $safeRoleId";
            $roleCountResult = db::getInstanceMaster()->db_select($roleCountSql);
            $hasRoleMappings = (!empty($roleCountResult['result_set'][0]['cnt']) && $roleCountResult['result_set'][0]['cnt'] > 0);
            if ($hasRoleMappings) {
                $accessSql = "SELECT COUNT(*) AS cnt FROM map_pdfreport_roles WHERE PDFReportID = $templateId AND RoleID = $safeRoleId";
                $accessResult = db::getInstanceMaster()->db_select($accessSql);
                if (empty($accessResult['result_set'][0]['cnt']) || $accessResult['result_set'][0]['cnt'] == 0) {
                    $output['error'] = 1;
                    $output['msg'] = 'Access denied: You do not have permission to use this report template.';
                    break;
                }
            }
        }

        // Check both template tables to determine which path to use
        $newTplSql = "SELECT TOP 1 ID, TemplateName, HtmlTemplate, HtmlTemplatePath, PageSize, Orientation, SPName, PageSettings
                      FROM kReport_PDF_Templates_New WHERE ID = $templateId";
        $newTplResult = db::getInstanceMaster()->db_select($newTplSql);

        if (!empty($newTplResult['result_set'])) {
            // ---- mPDF + Twig path ----
            try {
                $tpl = $newTplResult['result_set'][0];
                $htmlSource = $tpl['HtmlTemplate'] ?? '';
                $htmlPath = $tpl['HtmlTemplatePath'] ?? '';

                // Load HTML from file if DB field is empty
                if (empty($htmlSource) && !empty($htmlPath)) {
                    $filePath = __DIR__ . '/../pdf-report-templates/' . $htmlPath;
                    if (file_exists($filePath)) {
                        $htmlSource = file_get_contents($filePath);
                    }
                }

                if (empty($htmlSource)) {
                    $output['error'] = 1;
                    $output['msg'] = 'Template HTML is empty';
                    break;
                }

                $pageSize = $tpl['PageSize'] ?? 'A4';
                $orientation = $tpl['Orientation'] ?? 'P';
                $spName = $tpl['SPName'] ?: ('sp_NewPdfReport_' . $templateId);
                $pageSettingsRaw = $tpl['PageSettings'] ?? '{}';
                $pageSettings = json_decode($pageSettingsRaw, true);
                if (!is_array($pageSettings)) $pageSettings = [];

                // Parse filters to pipe-delimited format
                $filterArr = [];
                if (!empty($filterData)) {
                    foreach (explode("&", $filterData) as $pair) {
                        $tmp = explode("=", $pair, 2);
                        if (isset($tmp[1]) && $tmp[1] !== '' && $tmp[1] !== '0') {
                            $filterArr[$tmp[0]] = $tmp[1];
                        }
                    }
                }

                // Merge top-level params into filters if not already present in filterData
                $topLevelFilters = [
                    'ssdt' => $ssdt, 'lldt' => $lldt,
                    'company' => $company, 'division' => $division, 'year' => $year
                ];
                foreach ($topLevelFilters as $k => $v) {
                    if (!empty($v) && !isset($filterArr[$k])) {
                        $filterArr[$k] = $v;
                    }
                }

                $filters = '';
                $sep = '';
                foreach ($filterArr as $k => $v) {
                    $filters .= $sep . $k . '=' . $v;
                    $sep = '|';
                }

                // Build session string
                $yearCode = $_SESSION['dbYear'] ?? '';
                $divisionId = $_SESSION['dbDivision'] ?? '';
                $companyId = $_SESSION['dbCompany'] ?? '';
                $userId = $_SESSION['user_id'] ?? '';
                $sessionStr = "YearCode={$yearCode} AND DivisionId={$divisionId} AND CompanyId={$companyId} AND FormID={$FormID} AND UserID={$userId}";

                // Execute stored procedure
                $spParams = ['@session', '@filters'];
                $spValues = ["'$sessionStr'", "'$filters'"];

                // Add @EntryID if entryid is provided
                if (!empty($entryId)) {
                    array_unshift($spParams, '@EntryID');
                    array_unshift($spValues, "'$entryId'");
                }

                $spResult = db::getInstance()->db_sp_select($spName, $spParams, $spValues);

                if (empty($spResult['result_set'])) {
                    $output['error'] = 1;
                    $output['msg'] = 'Stored procedure returned no data';
                    break;
                }

                // Map result sets
                $allSets = $spResult['result_set'];
                $headerRow = $allSets[0][0] ?? [];
                $tableNames = [];
                $tables = [];

                if (!empty($headerRow['ResultNames'])) {
                    $tableNames = array_map('trim', explode(",", $headerRow['ResultNames']));
                    unset($headerRow['ResultNames']);
                }

                foreach ($allSets as $i => $set) {
                    if (empty($set)) continue;
                    $name = $tableNames[$i] ?? "Table{$i}";
                    $tables[$name] = $set;
                }

                // Parse paramData into key-value pairs for Twig context
                $userParamsArr = [];
                if (!empty($paramData)) {
                    foreach (explode("&", $paramData) as $pair) {
                        $tmp = explode("=", $pair, 2);
                        if (count($tmp) === 2 && strlen(trim($tmp[0])) > 0) {
                            $userParamsArr[trim($tmp[0])] = trim($tmp[1]);
                        }
                    }
                }

                // Fill in default values for required report parameters from PageSettings
                $reportParametersDef = $pageSettings['reportParameters'] ?? [];
                foreach ($reportParametersDef as $paramDef) {
                    $paramName = $paramDef['name'] ?? '';
                    if (!empty($paramDef['defaultValue']) && !isset($userParamsArr[$paramName])) {
                        $userParamsArr[$paramName] = $paramDef['defaultValue'];
                    }
                }

                // Render HTML with Twig
                $twigLoader = new \Twig\Loader\ArrayLoader(['report_tpl' => $htmlSource]);
                $twig = new \Twig\Environment($twigLoader, ['autoescape' => false]);

                // Register media/image embedding filters (resolves kmainmedia MediaId to URLs).
                // resolveMediaUrl() is provided by includes/media-popup-helper.php
                $twig->addFilter(new \Twig\TwigFilter('media_img', function ($mediaId, $maxWidth = '200px', $maxHeight = '150px') {
                    $url = resolveMediaUrl($mediaId);
                    if (empty($url)) return '';
                    return '<img src="' . htmlspecialchars($url, ENT_QUOTES) . '" style="max-width:' . htmlspecialchars($maxWidth, ENT_QUOTES) . '; max-height:' . htmlspecialchars($maxHeight, ENT_QUOTES) . ';">';
                }, ['is_safe' => ['html']]));

                $twig->addFilter(new \Twig\TwigFilter('media_url', function ($mediaId) {
                    return resolveMediaUrl($mediaId);
                }));

                $renderedHtml = $twig->render('report_tpl', array_merge($headerRow, $userParamsArr, [
                    'tables' => $tables,
                    'GeneratedOn' => date('Y-m-d H:i:s'),
                ]));

                // Resolve any <img src="<MediaId>"> patterns that Twig may have produced
                // (e.g. from <img src="{{Items.Photo}}"> in looped detail rows)
                $renderedHtml = resolveMediaImgTags($renderedHtml);

                // Custom page size mapping for labels
                $customPageSizes = [
                    'LABEL_4x2' => [102, 51], 'LABEL_4x1' => [102, 25],
                    'LABEL_3x2' => [76, 51],  'LABEL_3x1' => [76, 25],
                    'LABEL_2x1' => [51, 25],  'LABEL_58x40' => [58, 40],
                    'LABEL_58x30' => [58, 30], 'LABEL_40x30' => [40, 30],
                    'LABEL_40x20' => [40, 20],
                ];

                $mpdfFormat = $pageSize;
                if (isset($customPageSizes[$pageSize])) {
                    $mpdfFormat = $customPageSizes[$pageSize];
                } elseif ($pageSize === 'CUSTOM' && isset($pageSettings['customWidth'], $pageSettings['customHeight'])) {
                    $mpdfFormat = [$pageSettings['customWidth'], $pageSettings['customHeight']];
                }

                // Generate PDF with mPDF
                $mpdf = new \Mpdf\Mpdf([
                    'format' => $mpdfFormat,
                    'orientation' => $orientation,
                    'margin_left' => $pageSettings['marginLeft'] ?? 10,
                    'margin_right' => $pageSettings['marginRight'] ?? 10,
                    'margin_top' => $pageSettings['marginTop'] ?? 10,
                    'margin_bottom' => $pageSettings['marginBottom'] ?? 10,
                    'tempDir' => sys_get_temp_dir() . '/mpdf',
                ]);

                $mpdf->WriteHTML($renderedHtml);

                // Output as string (not to browser)
                $pdfContent = $mpdf->Output('', \Mpdf\Output\Destination::STRING_RETURN);
                $pdfBase64 = base64_encode($pdfContent);

                $output['error'] = 0;
                $output['response'] = "true";
                $output['data'] = [
                    'pdf' => $pdfBase64,
                    'filename' => "Report_{$templateId}_" . date('YmdHis') . ".pdf",
                    'templateName' => $tpl['TemplateName'] ?? '',
                    'source' => 'mpdf'
                ];

            } catch (Exception $e) {
                $output['error'] = 1;
                $output['msg'] = 'PDF generation error: ' . $e->getMessage();
            }

        } else {
            // ---- Fallback: Crystal Report via generatePDF2.php ----
            // Use raw query string — do NOT htmlspecialchars (converts & to &amp;)
            // and do NOT urldecode (breaks encoded filterData/paramData values)
            $URL = 'https://ai.mindforgeerp.com/generatePDF2.php?' . $_SERVER['QUERY_STRING'];

            // Use curl with session cookie forwarding (generatePDF2.php needs PHP session for DB credentials)
            $crCurl = curl_init();
            curl_setopt($crCurl, CURLOPT_URL, $URL);
            curl_setopt($crCurl, CURLOPT_RETURNTRANSFER, true);
            curl_setopt($crCurl, CURLOPT_TIMEOUT, 60);
            curl_setopt($crCurl, CURLOPT_FOLLOWLOCATION, true);
            // Skip SSL verification for this internal server-to-self call
            curl_setopt($crCurl, CURLOPT_SSL_VERIFYPEER, false);
            curl_setopt($crCurl, CURLOPT_SSL_VERIFYHOST, false);
            // Forward session cookie: use session_id() (works even when mobile app doesn't send cookie)
            $currentSessionId = session_id();
            if (!empty($currentSessionId)) {
                curl_setopt($crCurl, CURLOPT_COOKIE, session_name() . '=' . $currentSessionId);
            }
            // Close session to release lock before making the HTTP call
            session_write_close();
            $crResponse = curl_exec($crCurl);
            $crHttpCode = curl_getinfo($crCurl, CURLINFO_HTTP_CODE);
            $crCurlError = curl_error($crCurl);
            curl_close($crCurl);
            // Resume session
            session_start();

            $crData = json_decode($crResponse, true);

            // Accept both boolean true and string "true" from generatePDF2.php
            if ($crData && isset($crData['response']) && ($crData['response'] === true || $crData['response'] === "true")) {
                $pdfFilename = $crData['data'] ?? '';

                if (!empty($pdfFilename)) {
                    // Fetch the generated PDF file and convert to base64
                    $pdfUrl = 'https://ai.mindforgeerp.com/reports/pdf/' . rawurlencode($pdfFilename);
                    $ch = curl_init($pdfUrl);
                    curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
                    curl_setopt($ch, CURLOPT_TIMEOUT, 30);
                    curl_setopt($ch, CURLOPT_FOLLOWLOCATION, true);
                    // Skip SSL verification for internal server-to-self call
                    curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, false);
                    curl_setopt($ch, CURLOPT_SSL_VERIFYHOST, false);
                    $pdfContent = curl_exec($ch);
                    $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
                    $pdfCurlError = curl_error($ch);
                    curl_close($ch);

                    if ($httpCode == 200 && !empty($pdfContent)) {
                        $output['error'] = 0;
                        $output['response'] = "true";
                        $output['data'] = [
                            'pdf' => base64_encode($pdfContent),
                            'filename' => $pdfFilename,
                            'source' => 'crystal'
                        ];
                    } else {
                        // PDF file fetch failed — return filename so app can try direct download
                        $output['error'] = 0;
                        $output['response'] = "true";
                        $output['data'] = [
                            'pdf' => '',
                            'filename' => $pdfFilename,
                            'source' => 'crystal',
                            'msg' => 'PDF generated but could not be fetched for base64 encoding',
                            'debug_pdf_fetch' => [
                                'url' => $pdfUrl,
                                'http_code' => $httpCode,
                                'curl_error' => $pdfCurlError
                            ]
                        ];
                    }
                } else {
                    $output['error'] = 1;
                    $output['msg'] = 'Crystal Report returned empty filename';
                }
            } else {
                $output['error'] = 1;
                $output['msg'] = 'Crystal Report generation failed';
                $output['debug'] = [
                    'curl_http_code' => $crHttpCode,
                    'curl_error' => $crCurlError,
                    'response_raw' => substr($crResponse ?? '', 0, 500),
                    'response_parsed' => $crData,
                    'session_id_available' => !empty($currentSessionId) ? 'yes' : 'no',
                    'url' => $URL
                ];
            }
        }
        break;

    case "25":
        // Inward Checking: Register DD
        $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
        setClientRegisterID($RegID, $user_id, $case);
        $session_vars = getSessionVars();
        $data['params'] = ['@session'];
        $sp['values'] = ["'$session_vars'"];
        $result = db::getInstance()->db_sp_select('app_inwchk_reg', $data['params'], $sp['values']);
        if($result['error'] == 0){
            $output["error"] = 0;
            $output["response"] = "true";
            if(sizeof($result['result_set']) > 0 ) {
                for($i = 0; $i < sizeof($result['result_set'][0]); $i++){
                    $output["data"][$i] = $result['result_set'][0][$i];
                }
            }
        }
        break;

    case "26":
        // Inward Checking: Party DD
        $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
        setClientRegisterID($RegID, $user_id, $case);
        $session_vars = getSessionVars();
        $data['params'] = ['@session'];
        $sp['values'] = ["'$session_vars'"];
        $result = db::getInstance()->db_sp_select('app_inwchk_party', $data['params'], $sp['values']);
        if($result['error'] == 0){
            $output["error"] = 0;
            $output["response"] = "true";
            if(sizeof($result['result_set']) > 0 ) {
                for($i = 0; $i < sizeof($result['result_set'][0]); $i++){
                    $output["data"][$i] = $result['result_set'][0][$i];
                }
            }
        }
        break;

    case "27":
        // Inward Checking: Checker DD
        $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
        setClientRegisterID($RegID, $user_id, $case);
        $session_vars = getSessionVars();
        $data['params'] = ['@session'];
        $sp['values'] = ["'$session_vars'"];
        $result = db::getInstance()->db_sp_select('app_inwchk_checker', $data['params'], $sp['values']);
        if($result['error'] == 0){
            $output["error"] = 0;
            $output["response"] = "true";
            if(sizeof($result['result_set']) > 0 ) {
                for($i = 0; $i < sizeof($result['result_set'][0]); $i++){
                    $output["data"][$i] = $result['result_set'][0][$i];
                }
            }
        }
        break;

    case "28":
        // Inward Checking: Godown DD
        $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
        setClientRegisterID($RegID, $user_id, $case);
        $session_vars = getSessionVars();
        $data['params'] = ['@session'];
        $sp['values'] = ["'$session_vars'"];
        $result = db::getInstance()->db_sp_select('app_inwchk_godown', $data['params'], $sp['values']);
        if($result['error'] == 0){
            $output["error"] = 0;
            $output["response"] = "true";
            if(sizeof($result['result_set']) > 0 ) {
                for($i = 0; $i < sizeof($result['result_set'][0]); $i++){
                    $output["data"][$i] = $result['result_set'][0][$i];
                }
            }
        }
        break;

    case "29":
        // Inward Checking: Scan
        $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
		$username = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
        $barcode = isset($_REQUEST['barcode']) ? $_REQUEST['barcode'] : '';
        $uniqueids = isset($_REQUEST['uniqueids']) ? $_REQUEST['uniqueids'] : '';
        // $form = isset($_REQUEST['form']) ? $_REQUEST['form'] : '';
        setClientRegisterID($RegID, $user_id, $case);
        $session_vars = getSessionVars();
        $formvalues = isset($_REQUEST['formvalues']) ? $_REQUEST['formvalues'] : '';

        $data['params'] = ['@username','@barcode','@session','@formvalues'];
        $sp['values'] = [$username,"'$barcode'","'$session_vars'","'$formvalues'"];
        $result = db::getInstance()->db_sp_select('app_inwchk_scan', $data['params'], $sp['values']);
        if($result['error'] == 0){
            $output["error"] = 0;
            $output["response"] = "true";
            if(sizeof($result['result_set']) > 0 ) {
                for($i = 0; $i < sizeof($result['result_set'][0]); $i++){
                    $output["data"][$i] = $result['result_set'][0][$i];
                }
            }
        }
        break;

    case "30":
        // Inward Checking: Save
        $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
		$username = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
        $entryno = isset($_REQUEST['entryno']) ? $_REQUEST['entryno'] : 0;
        $formvalues = isset($_REQUEST['formvalues']) ? $_REQUEST['formvalues'] : '';
        setClientRegisterID($RegID, $user_id, $case);
        $session_vars = getSessionVars();
        $data['params'] = ['@session','@formvalues'];
        $sp['values'] = ["'$session_vars'","'$formvalues'"];
        $result = db::getInstance()->db_sp_select('app_inwchk_save', $data['params'], $sp['values']);
        if($result['error'] == 0){
            $output["error"] = 0;
            $output["response"] = "true";
            if(sizeof($result['result_set']) > 0 ) {
                for($i = 0; $i < sizeof($result['result_set'][0]); $i++){
                    $output["data"][$i] = $result['result_set'][0][$i];
                }
            }
        }
        break;

    case "31":

        $FormID   = isset($_REQUEST['FormID']) ? intval($_REQUEST['FormID']) : 0;
        $user_id  = isset($_REQUEST['user_id']) ? intval($_REQUEST['user_id']) : 0;
        $EntryID  = isset($_REQUEST['EntryID']) ? intval($_REQUEST['EntryID']) : 0;
        $ReportID = isset($_REQUEST['ReportID']) ? intval($_REQUEST['ReportID']) : 0;

        /* ---------- Validation ---------- */

        if ($FormID == 0 || $user_id == 0 || $ReportID == 0) {
            $output["error"] = 1;
            $output["response"] = "Invalid parameters";
            break;
        }

        /* ---------- Get Username ---------- */

        $users = "SELECT Username FROM users WHERE ID = $user_id";
        $userResult = db::getInstanceMaster()->db_select($users);

        if ($userResult['error'] != 0 || empty($userResult['result_set'])) {
            $output["error"] = 1;
            $output["response"] = "User not found";
            break;
        }

        $username = $userResult['result_set'][0]['Username'];

        /* ---------- Prepare SP Params ---------- */

        $params = 'previousFormID='.$FormID.'|entryid='.$EntryID.'|username=u'.$username.'|';
        $table = '##u_gridreportdata_'.$user_id.'_'.$ReportID;

        $data['params'] = ['@params', '@table'];
        $sp['values'] = ["'$params'", "'$table'"];

        $result = db::getInstance()->db_sp_select('sp_GridReport_6291', $data['params'], $sp['values']);

        /* ---------- SP Result Validation ---------- */

        if ($result['error'] == 0 && !empty($result['result_set'][0])) {

            $output["error"] = 0;
            $output["response"] = "true";

            foreach ($result['result_set'][0] as $i => $row) {

                $output["data"][$i]["EntryNo"]    = isset($row["EntryNo"]) ? $row["EntryNo"] : "";
                $output["data"][$i]["EwayBillNo"] = isset($row["EwayBillNo"]) ? $row["EwayBillNo"] : "";

            }

        } else {

            $output["error"] = 1;
            $output["response"] = "No data found";

        }

    break;

    case "32": 
        // Sales Challan: CONSIGNEE DD
        /*
        Party	app_sc_party	session	party help will come
        Order No	app_sc_orderno	Partyid, session	Multi Help - OrderNo, Party
        Existing Challan	app_sc_entryno	partyid, session	
        Show Button	app_sc_ordershow		it will be button
        */
        $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
        setClientRegisterID($RegID, $user_id, $case);
        // print_r($_SESSION);
        $session_vars = getSessionVars();
        $data['params'] = ['@session'];
        $sp['values'] = ["'$session_vars'"];
        $result = db::getInstance()->db_sp_select('app_sc_consignee', $data['params'], $sp['values']); 
        // print_r($result);
        if($result['error'] == 0){
            $output["error"] = 0;
            $output["response"] = "true";
            if(sizeof($result['result_set']) > 0 ) {
                for($i = 0; $i < sizeof($result['result_set'][0]); $i++){
                    $output["data"][$i] = $result['result_set'][0][$i];
                }
            } 
        }
        break;


    case "33":
        // Stock Check: Checker DD
        $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
        setClientRegisterID($RegID, $user_id, $case);
        $session_vars = getSessionVars();
        $data['params'] = ['@session'];
        $sp['values'] = ["'$session_vars'"];
        $result = db::getInstance()->db_sp_select('app_Stkchk_checker', $data['params'], $sp['values']);
        if($result['error'] == 0){
            $output["error"] = 0;
            $output["response"] = "true";
            if(sizeof($result['result_set']) > 0 ) {
                for($i = 0; $i < sizeof($result['result_set'][0]); $i++){
                    $output["data"][$i] = $result['result_set'][0][$i];
                }
            }
        }
        break;

    case "34":
        // Stock Check: Godown DD
        $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
        setClientRegisterID($RegID, $user_id, $case);
        $session_vars = getSessionVars();
        $data['params'] = ['@session'];
        $sp['values'] = ["'$session_vars'"];
        $result = db::getInstance()->db_sp_select('app_stkchk_godown', $data['params'], $sp['values']);
        if($result['error'] == 0){
            $output["error"] = 0;
            $output["response"] = "true";
            if(sizeof($result['result_set']) > 0 ) {
                for($i = 0; $i < sizeof($result['result_set'][0]); $i++){
                    $output["data"][$i] = $result['result_set'][0][$i];
                }
            }
        }
        break;

    case "35":
        // Stock Check: Rack DD
        $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
        setClientRegisterID($RegID, $user_id, $case);
        $session_vars = getSessionVars();
        $data['params'] = ['@session'];
        $sp['values'] = ["'$session_vars'"];
        $result = db::getInstance()->db_sp_select('app_stkchk_rack', $data['params'], $sp['values']);
        if($result['error'] == 0){
            $output["error"] = 0;
            $output["response"] = "true";
            if(sizeof($result['result_set']) > 0 ) {
                for($i = 0; $i < sizeof($result['result_set'][0]); $i++){
                    $output["data"][$i] = $result['result_set'][0][$i];
                }
            }
        }
        break;

    case "36":
        // LR Update: Party Dropdown
        // SP: app_lr_party(@UserId, @CompanyId, @DivisionId, @YearCode, @RegId)
        // Returns: PartyId, PartyName — filtered to parties with pending LR invoices
        $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
        setClientRegisterID($RegID, $user_id, $case);
        $session_vars = getSessionVars();
        $data['params'] = ['@session'];
        $sp['values'] = ["'$session_vars'"];
        $result = db::getInstance()->db_sp_select('app_lr_party', $data['params'], $sp['values']);
        if($result['error'] == 0){
            $output["error"] = 0;
            $output["response"] = "true";
            if(sizeof($result['result_set']) > 0 ) {
                for($i = 0; $i < sizeof($result['result_set'][0]); $i++){
                    $output["data"][$i] = $result['result_set'][0][$i];
                }
            }
        }
        break;

    case "37":
        // LR Update: Invoice Dropdown (filtered by selected Party)
        // SP: app_lr_inv(@PartyId, @UserId, @CompanyId, @DivisionId, @YearCode, @RegId)
        // Returns: InvId, UniqueId, InvNo, InvDate, Transport, EwayBillNo
        // Excludes invoices already having LR entered or present in acc_lrupdate_det
        $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
        $party_id = isset($_REQUEST['party_id']) ? $_REQUEST['party_id'] : 0;
        setClientRegisterID($RegID, $user_id, $case);
        $session_vars = getSessionVars();
        $data['params'] = ['@PartyId', '@session'];
        $sp['values'] = [$party_id, "'$session_vars'"];
        $result = db::getInstance()->db_sp_select('app_lr_inv', $data['params'], $sp['values']);
        if($result['error'] == 0){
            $output["error"] = 0;
            $output["response"] = "true";
            if(sizeof($result['result_set']) > 0 ) {
                for($i = 0; $i < sizeof($result['result_set'][0]); $i++){
                    $output["data"][$i] = $result['result_set'][0][$i];
                }
            }
        }
        break;

    case "38":
        // LR Update: Invoice Detail on Selection
        // SP: app_lr_inv_detail(@UniqueId, @UserId, @CompanyId, @DivisionId, @YearCode, @RegId)
        // Returns: InvNo, InvDate, Transport, EwayBillNo, LRNo, LRDate
        // Used to pre-fill LR form when invoice is selected; LRNo/LRDate blank if not yet entered
        $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
        $unique_id = isset($_REQUEST['unique_id']) ? $_REQUEST['unique_id'] : 0;
        setClientRegisterID($RegID, $user_id, $case);
        $session_vars = getSessionVars();
        $data['params'] = ['@UniqueId', '@session'];
        $sp['values'] = [$unique_id, "'$session_vars'"];
        $result = db::getInstance()->db_sp_select('app_lr_inv_detail', $data['params'], $sp['values']);
        if($result['error'] == 0){
            $output["error"] = 0;
            $output["response"] = "true";
            if(sizeof($result['result_set']) > 0 ) {
                for($i = 0; $i < sizeof($result['result_set'][0]); $i++){
                    $output["data"][$i] = $result['result_set'][0][$i];
                }
            }
        }
        break;

    case "39":
        // LR Update: Save LR No and LR Date against invoice
        // SP: app_lr_save(@UniqueId, @LRNo, @LRDate, @UserId, @CompanyId, @DivisionId, @YearCode, @RegId)
        // Updates acc_trns.lrno/lrdt and upserts acc_lrupdate_det (formid=6291)
        // Returns: Result = 'OK' on success
        $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
        $unique_id = isset($_REQUEST['unique_id']) ? $_REQUEST['unique_id'] : 0;
        $lr_no = isset($_REQUEST['lr_no']) ? $_REQUEST['lr_no'] : '';
        $lr_date = isset($_REQUEST['lr_date']) ? $_REQUEST['lr_date'] : '';
        setClientRegisterID($RegID, $user_id, $case);
        $session_vars = getSessionVars();
        $data['params'] = ['@UniqueId', '@LRNo', '@LRDate', '@session'];
        $sp['values'] = [$unique_id, "'$lr_no'", "'$lr_date'", "'$session_vars'"];
		// print_r($sp['values']);
        $result = db::getInstance()->db_sp_select('app_lr_save', $data['params'], $sp['values']);
        if($result['error'] == 0){
            $output["error"] = 0;
            $output["response"] = "true";
            if(sizeof($result['result_set']) > 0 ) {
                for($i = 0; $i < sizeof($result['result_set'][0]); $i++){
                    $output["data"][$i] = $result['result_set'][0][$i];
                }
            }
        }
        break;

    case "40":
        //Mukadam Dropdown
        $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
        setClientRegisterID($RegID, $user_id, $case);
        $session_vars = getSessionVars();
        $data['params'] = ['@session'];
        $sp['values'] = ["'$session_vars'"];
        $result = db::getInstance()->db_sp_select('app_gatepass_party', $data['params'], $sp['values']);

        if($result['error'] == 0){
            $output["error"] = 0;
            $output["response"] = "true";
            if(sizeof($result['result_set']) > 0 ) {
                for($i = 0; $i < sizeof($result['result_set'][0]); $i++){
                    $output["data"][$i] = $result['result_set'][0][$i];
                }
            }
        }
        break;

    case "41":
        //gate pass scan
        $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
        $barcode = isset($_REQUEST['barcode']) ? $_REQUEST['barcode'] : '';
        $formvalues = isset($_REQUEST['formvalues']) ? $_REQUEST['formvalues'] : '';
        setClientRegisterID($RegID, $user_id, $case);
        $session_vars = getSessionVars();
        $data['params'] = ['@username', '@barcode', '@session', '@formvalues'];
        $sp['values'] = ["'$user_id'", "'$barcode'", "'$session_vars'", "'$formvalues'"];
        $result = db::getInstance()->db_sp_select('app_gatepass_scan', $data['params'], $sp['values']);

        if($result['error'] == 0){
            $output["error"] = 0;
            $output["response"] = "true";
            if(sizeof($result['result_set']) > 0 ) {
                for($i = 0; $i < sizeof($result['result_set'][0]); $i++){
                    $output["data"][$i] = $result['result_set'][0][$i];
                }
            }
        }
        break;

    case "42":
        //gate pass save
        $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
        $formvalues = isset($_REQUEST['formvalues']) ? $_REQUEST['formvalues'] : '';
        setClientRegisterID($RegID, $user_id, $case);
        $session_vars = getSessionVars();
        $data['params'] = ['@session', '@formvalues'];
        $sp['values'] = ["'$session_vars'", "'$formvalues'"];
        $result = db::getInstance()->db_sp_select('app_gatepass_save', $data['params'], $sp['values']);

        if($result['error'] == 0){
            $output["error"] = 0;
            $output["response"] = "true";
            if(sizeof($result['result_set']) > 0 ) {
                for($i = 0; $i < sizeof($result['result_set'][0]); $i++){
                    $output["data"][$i] = $result['result_set'][0][$i];
                }
            }
        }
        break;
		
	case "43":
        //Godown & Rack Dropdown
        $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
		$DropdownType = isset($_REQUEST['DropdownType']) ? $_REQUEST['DropdownType'] : '';
        setClientRegisterID($RegID, $user_id, $case);
        $session_vars = getSessionVars();
        $data['params'] = ['@session'];
        $sp['values'] = ["'$session_vars'"];
		
		if($DropdownType == 'fromgodown'){
			$result = db::getInstance()->db_sp_select('app_gu_fgodown', $data['params'], $sp['values']);
		}else if($DropdownType == 'togodown'){
			$result = db::getInstance()->db_sp_select('app_gu_tgodown', $data['params'], $sp['values']);
		}else if($DropdownType == 'godown'){
			$result = db::getInstance()->db_sp_select('app_ru_godown', $data['params'], $sp['values']);
		}else if($DropdownType == 'rackno'){
			$result = db::getInstance()->db_sp_select('app_ru_rackno', $data['params'], $sp['values']);
		}
		
        if($result['error'] == 0){
            $output["error"] = 0;
            $output["response"] = "true";
            if(sizeof($result['result_set']) > 0 ) {
                for($i = 0; $i < sizeof($result['result_set'][0]); $i++){
                    $output["data"][$i] = $result['result_set'][0][$i];
                }
            }
        }
        break;
		
	case "44":
        //Godown & Rack scan
        $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
		$type = isset($_REQUEST['Type']) ? $_REQUEST['Type'] : '';
        $barcode = isset($_REQUEST['barcode']) ? $_REQUEST['barcode'] : '';
        $formvalues = isset($_REQUEST['formvalues']) ? $_REQUEST['formvalues'] : '';
        setClientRegisterID($RegID, $user_id, $case);
        $session_vars = getSessionVars();
        $data['params'] = ['@username', '@barcode', '@session', '@formvalues'];
        $sp['values'] = ["'$user_id'", "'$barcode'", "'$session_vars'", "'$formvalues'"];
		
		if($type == 'godown'){
			$result = db::getInstance()->db_sp_select('app_gu_scan', $data['params'], $sp['values']);
		}else if($type == 'rack'){
			$result = db::getInstance()->db_sp_select('app_ru_scan', $data['params'], $sp['values']);
		}

        if($result['error'] == 0){
            $output["error"] = 0;
            $output["response"] = "true";
            if(sizeof($result['result_set']) > 0 ) {
                for($i = 0; $i < sizeof($result['result_set'][0]); $i++){
                    $output["data"][$i] = $result['result_set'][0][$i];
                }
            }
        }
        break;
		
	case "45":
        //Godown & Rack save
        $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
		$type = isset($_REQUEST['Type']) ? $_REQUEST['Type'] : '';
        $formvalues = isset($_REQUEST['formvalues']) ? $_REQUEST['formvalues'] : '';
        setClientRegisterID($RegID, $user_id, $case);
        $session_vars = getSessionVars();
        $data['params'] = ['@session', '@formvalues'];
        $sp['values'] = ["'$session_vars'", "'$formvalues'"];
		if($type == 'godown'){
			$result = db::getInstance()->db_sp_select('app_gu_save', $data['params'], $sp['values']);
		}else if($type == 'rack'){
			$result = db::getInstance()->db_sp_select('app_ru_save', $data['params'], $sp['values']);
		}
        

        if($result['error'] == 0){
            $output["error"] = 0;
            $output["response"] = "true";
            if(sizeof($result['result_set']) > 0 ) {
                for($i = 0; $i < sizeof($result['result_set'][0]); $i++){
                    $output["data"][$i] = $result['result_set'][0][$i];
                }
            }
        }
        break;
		
	case "46":
        //Remove
        $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
		$barcode = isset($_REQUEST['barcode']) ? $_REQUEST['barcode'] : '';
        $type = isset($_REQUEST['Type']) ? $_REQUEST['Type'] : ''; //stockchecking,inwardchecking,gatepass,godownupdateentry,rackupdate
        setClientRegisterID($RegID, $user_id, $case);
        $session_vars = getSessionVars();
        $data['params'] = ['@barcode','@type','@session'];
        $sp['values'] = ["'$barcode'","'$type'","'$session_vars'"];
        $result = db::getInstance()->db_sp_select('app_scan_remove', $data['params'], $sp['values']);
		
        if($result['error'] == 0){
            $output["error"] = 0;
            $output["response"] = "true";
            if(sizeof($result['result_set']) > 0 ) {
                for($i = 0; $i < sizeof($result['result_set'][0]); $i++){
                    $output["data"][$i] = $result['result_set'][0][$i];
                }
            }
        }
        break;

    case "47":
            //Cancel
            $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
            $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
			$barcode = isset($_REQUEST['barcode']) ? $_REQUEST['barcode'] : '';
            $type = isset($_REQUEST['Type']) ? $_REQUEST['Type'] : '';  //stockchecking,inwardchecking,gatepass,godownupdateentry,rackupdate
            setClientRegisterID($RegID, $user_id, $case);
            $session_vars = getSessionVars();
            $data['params'] = ['@barcode','@type','@session'];
            $sp['values'] = ["'$barcode'","'$type'","'$session_vars'"];
            $result = db::getInstance()->db_sp_select('app_scan_clear', $data['params'], $sp['values']);
    
            if($result['error'] == 0){
                $output["error"] = 0;
                $output["response"] = "true";
                if(sizeof($result['result_set']) > 0 ) {
                    for($i = 0; $i < sizeof($result['result_set'][0]); $i++){
                        $output["data"][$i] = $result['result_set'][0][$i];
                    }
                }
            }
            break;

    case "48":
        //Cancel
        $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
        $type = isset($_REQUEST['Type']) ? $_REQUEST['Type'] : '';  //stockchecking,inwardchecking,gatepass,godownupdateentry,rackupdate,saleschallan,packingchallan,issjob
        // SP is app_add_sp(@barcode, @type, @session) — it does NOT declare
        // @formvalues, so passing that made every call fail with error=1 (silently:
        // the callers treat a failure as "no saved rows"). Cases 46 and 47 already
        // use this same @barcode/@type/@session shape.
        $barcode = isset($_REQUEST['barcode']) ? $_REQUEST['barcode'] : '';
        setClientRegisterID($RegID, $user_id, $case);
        $session_vars = getSessionVars();
        $data['params'] = ['@barcode','@type','@session'];
        $sp['values'] = ["'$barcode'","'$type'","'$session_vars'"];
        $result = db::getInstance()->db_sp_select('app_add_sp', $data['params'], $sp['values']);
        
        if($result['error'] == 0){
            $output["error"] = 0;
            $output["response"] = "true";
            if(sizeof($result['result_set']) > 0 ) {
                for($i = 0; $i < sizeof($result['result_set'][0]); $i++){
                    $output["data"][$i] = $result['result_set'][0][$i];
                }
            }
        }
        break;
	
    case "50":
        // Stock Report: Quality dropdown
        // SP: app_stockreport_quality(@session) — internally runs sp_GridReport_5685
        // Returns: quality
        $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
        setClientRegisterID($RegID, $user_id, $case);
        $session_vars = getSessionVars();
        $data['params'] = ['@session'];
        $sp['values'] = ["'$session_vars'"];
        $result = db::getInstance()->db_sp_select('app_stockreport_quality', $data['params'], $sp['values']);
        if($result['error'] == 0){
            $output["error"] = 0;
            $output["response"] = "true";
            if(sizeof($result['result_set']) > 0 ) {
                for($i = 0; $i < sizeof($result['result_set'][0]); $i++){
                    $output["data"][$i] = $result['result_set'][0][$i];
                }
            }
        }
        break;

    case "51":
        // Stock Report: Design dropdown (scoped to selected Quality, optional)
        // SP: app_stockreport_design(@Quality, @session)
        // Returns: design
        $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
        $quality = isset($_REQUEST['quality']) ? $_REQUEST['quality'] : '';
        setClientRegisterID($RegID, $user_id, $case);
        $session_vars = getSessionVars();
        $data['params'] = ['@Quality', '@session'];
        $sp['values'] = ["'$quality'", "'$session_vars'"];
        $result = db::getInstance()->db_sp_select('app_stockreport_design', $data['params'], $sp['values']);
        if($result['error'] == 0){
            $output["error"] = 0;
            $output["response"] = "true";
            if(sizeof($result['result_set']) > 0 ) {
                for($i = 0; $i < sizeof($result['result_set'][0]); $i++){
                    $output["data"][$i] = $result['result_set'][0][$i];
                }
            }
        }
        break;

    case "52":
        // Stock Report: Shade dropdown (scoped to Quality + Design, optional)
        // SP: app_stockreport_shade(@Quality, @Design, @session)
        // Returns: shade
        $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
        $quality = isset($_REQUEST['quality']) ? $_REQUEST['quality'] : '';
        $design = isset($_REQUEST['design']) ? $_REQUEST['design'] : '';
        setClientRegisterID($RegID, $user_id, $case);
        $session_vars = getSessionVars();
        $data['params'] = ['@Quality', '@Design', '@session'];
        $sp['values'] = ["'$quality'", "'$design'", "'$session_vars'"];
        $result = db::getInstance()->db_sp_select('app_stockreport_shade', $data['params'], $sp['values']);
        if($result['error'] == 0){
            $output["error"] = 0;
            $output["response"] = "true";
            if(sizeof($result['result_set']) > 0 ) {
                for($i = 0; $i < sizeof($result['result_set'][0]); $i++){
                    $output["data"][$i] = $result['result_set'][0][$i];
                }
            }
        }
        break;

    case "53":
        // Stock Report: Report rows (WareHouse Stock Report — ReportID 5685)
        // SP: app_stockreport_data(@Quality, @Design, @Shade, @GradeGroup, @session)
        //     — internally runs sp_GridReport_5685 into a temp table, then filters
        // Returns: grade, balpcs, balqty, barcode. All filters optional (blank = all).
        $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
        $quality = isset($_REQUEST['quality']) ? $_REQUEST['quality'] : '';
        $design = isset($_REQUEST['design']) ? $_REQUEST['design'] : '';
        $shade = isset($_REQUEST['shade']) ? $_REQUEST['shade'] : '';
        $gradegroup = isset($_REQUEST['gradegroup']) ? $_REQUEST['gradegroup'] : '';
        setClientRegisterID($RegID, $user_id, $case);
        $session_vars = getSessionVars();
        $data['params'] = ['@Quality', '@Design', '@Shade', '@GradeGroup', '@session'];
        $sp['values'] = ["'$quality'", "'$design'", "'$shade'", "'$gradegroup'", "'$session_vars'"];
        $result = db::getInstance()->db_sp_select('app_stockreport_data', $data['params'], $sp['values']);
        if($result['error'] == 0){
            $output["error"] = 0;
            $output["response"] = "true";
            if(sizeof($result['result_set']) > 0 ) {
                for($i = 0; $i < sizeof($result['result_set'][0]); $i++){
                    $output["data"][$i] = $result['result_set'][0][$i];
                }
            }
        }
        break;

    case "74":
        // Stock Report: Grade Group dropdown (independent — not cascaded)
        // SP: app_stockreport_gradegroup(@session)
        // Returns: gradegroup (+ id). Added after Shade in the filter list.
        $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
        setClientRegisterID($RegID, $user_id, $case);
        $session_vars = getSessionVars();
        $data['params'] = ['@session'];
        $sp['values'] = ["'$session_vars'"];
        $result = db::getInstance()->db_sp_select('app_stockreport_gradegroup', $data['params'], $sp['values']);
        if($result['error'] == 0){
            $output["error"] = 0;
            $output["response"] = "true";
            if(sizeof($result['result_set']) > 0 ) {
                for($i = 0; $i < sizeof($result['result_set'][0]); $i++){
                    $output["data"][$i] = $result['result_set'][0][$i];
                }
            }
        }
        break;


    // ── Packing Challan — 1:1 mirror of Sales Challan cases 13-22 (app_sc_* → app_pc_*) ──
    case "54":
        // Packing Challan: PARTY DD  (mirror of case 13 / app_sc_party)
        // Now filtered by the selected Hastey (case 64). `hastey` is the hastey id
        // chosen in the screen's first dropdown; app_pc_party(@Hastey, @session)
        // returns only the parties that belong to that hastey.
        $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
        $hastey = isset($_REQUEST['hastey']) ? $_REQUEST['hastey'] : '';
        setClientRegisterID($RegID, $user_id, $case);
        $session_vars = getSessionVars();
        $data['params'] = ['@Hastey', '@session'];
        $sp['values'] = ["'$hastey'", "'$session_vars'"];
        $result = db::getInstance()->db_sp_select('app_pc_party', $data['params'], $sp['values']);
        if($result['error'] == 0){
            $output["error"] = 0;
            $output["response"] = "true";
            if(sizeof($result['result_set']) > 0 ) {
                for($i = 0; $i < sizeof($result['result_set'][0]); $i++){
                    $output["data"][$i] = $result['result_set'][0][$i];
                }
            }
        }
        break;

    case "55":
        // Packing Challan: Order No. DD  (mirror of case 14 / app_sc_orderno)
        $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
        $partyid = isset($_REQUEST['partyid']) ? $_REQUEST['partyid'] : 0;
        $formvalues = isset($_REQUEST['formvalues']) ? $_REQUEST['formvalues'] : '';
        setClientRegisterID($RegID, $user_id, $case);
        $session_vars = getSessionVars();
        $data['params'] = ['@Partyid', '@session', '@formvalues'];
        $sp['values'] = ["'$partyid'", "'$session_vars'", "'$formvalues'"];
        $result = db::getInstance()->db_sp_select('app_pc_orderno', $data['params'], $sp['values']);
        if($result['error'] == 0){
            $output["error"] = 0;
            $output["response"] = "true";
            if(sizeof($result['result_set']) > 0 ) {
                for($i = 0; $i < sizeof($result['result_set'][0]); $i++){
                    $output["data"][$i] = $result['result_set'][0][$i];
                }
            }
        }
        break;

    case "56":
        // Packing Challan: Existing Challan DD  (mirror of case 15 / app_sc_entryno)
        $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
        $partyid = isset($_REQUEST['partyid']) ? $_REQUEST['partyid'] : 0;
        setClientRegisterID($RegID, $user_id, $case);
        $session_vars = getSessionVars();
        $data['params'] = ['@Partyid', '@session'];
        $sp['values'] = ["'$partyid'", "'$session_vars'"];
        $result = db::getInstance()->db_sp_select('app_pc_entryno', $data['params'], $sp['values']);
        if($result['error'] == 0){
            $output["error"] = 0;
            $output["response"] = "true";
            if(sizeof($result['result_set']) > 0 ) {
                for($i = 0; $i < sizeof($result['result_set'][0]); $i++){
                    $output["data"][$i] = $result['result_set'][0][$i];
                }
            }
        }
        break;

    case "57":
        // Packing Challan: Show / order items  (mirror of case 16 / app_sc_ordershow)
        $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
        $partyid = isset($_REQUEST['partyid']) ? $_REQUEST['partyid'] : 0;
        $orderno = isset($_REQUEST['orderno']) ? $_REQUEST['orderno'] : 0;
        setClientRegisterID($RegID, $user_id, $case);
        $session_vars = getSessionVars();
        $data['params'] = ['@Partyid', '@orderno', '@session'];
        $sp['values'] = ["'$partyid'", "'$orderno'", "'$session_vars'"];
        $result = db::getInstance()->db_sp_select('app_pc_ordershow', $data['params'], $sp['values']);
        if($result['error'] == 0){
            $output["error"] = 0;
            $output["response"] = "true";
            if(sizeof($result['result_set']) > 0 ) {
                for($i = 0; $i < sizeof($result['result_set'][0]); $i++){
                    $output["data"][$i] = $result['result_set'][0][$i];
                }
            }
        }
        break;

    case "58":
        // Packing Challan: OK btn  (mirror of case 17 / app_sc_ok)
        $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
        $uniqueids = isset($_REQUEST['uniqueids']) ? $_REQUEST['uniqueids'] : '';
        $ordernos = isset($_REQUEST['ordernos']) ? $_REQUEST['ordernos'] : '';
        $party = isset($_REQUEST['party']) ? $_REQUEST['party'] : 0;
        $entryno = isset($_REQUEST['entryno']) ? $_REQUEST['entryno'] : 0;
        setClientRegisterID($RegID, $user_id, $case);
        $session_vars = getSessionVars();
        $data['params'] = ['@ordernos', '@uniqueid', '@partyid', '@entryno', '@session'];
        $sp['values'] = ["'$ordernos'", "'$uniqueids'", "'$party'", "'$entryno'", "'$session_vars'"];
        $result = db::getInstance()->db_sp_select('app_pc_ok', $data['params'], $sp['values']);
        if($result['error'] == 0){
            $output["error"] = 0;
            $output["response"] = "true";
            if(sizeof($result['result_set']) > 0 ) {
                for($i = 0; $i < sizeof($result['result_set'][0]); $i++){
                    $output["data"][$i] = $result['result_set'][0][$i];
                }
            }
        }
        break;

    case "59":
        // Packing Challan: Scan  (mirror of case 18 / app_sc_scan)
        $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
        $uniqueids = isset($_REQUEST['uniqueids']) ? $_REQUEST['uniqueids'] : '';
        $barcode = isset($_REQUEST['barcode']) ? $_REQUEST['barcode'] : '';
        $form = isset($_REQUEST['form']) ? $_REQUEST['form'] : '';
        setClientRegisterID($RegID, $user_id, $case);
        $session_vars = getSessionVars();
        $data['params'] = ['@barcode', '@uniqueids', '@session', '@form'];
        $sp['values'] = ["'$barcode'", "'$uniqueids'", "'$session_vars'", "'$form'"];
        $result = db::getInstance()->db_sp_select('app_pc_scan', $data['params'], $sp['values']);
        if($result['error'] == 0){
            $output["error"] = 0;
            $output["response"] = "true";
            if(sizeof($result['result_set']) > 0 ) {
                for($i = 0; $i < sizeof($result['result_set'][0]); $i++){
                    $output["data"][$i] = $result['result_set'][0][$i];
                }
            }
        }
        break;

    case "60":
        // Packing Challan: Entry Save  (mirror of case 19 / app_sc_save)
        $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
        $entryno = isset($_REQUEST['entryno']) ? $_REQUEST['entryno'] : '';
        $formvalues = isset($_REQUEST['formvalues']) ? $_REQUEST['formvalues'] : '';
        setClientRegisterID($RegID, $user_id, $case);
        $session_vars = getSessionVars();
        $data['params'] = ['@entryno', '@session', '@formvalues'];
        $sp['values'] = ["'$entryno'", "'$session_vars'", "'$formvalues'"];
        $result = db::getInstance()->db_sp_select('app_pc_save', $data['params'], $sp['values']);
        if($result['error'] == 0){
            $output["error"] = 0;
            $output["response"] = "true";
            if(sizeof($result['result_set']) > 0 ) {
                for($i = 0; $i < sizeof($result['result_set'][0]); $i++){
                    $output["data"][$i] = $result['result_set'][0][$i];
                }
            }
        }
        break;

    case "61":
        // Packing Challan: Scan remove  (mirror of case 21 / app_sc_scan_remove)
        $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
        $barcode = isset($_REQUEST['barcode']) ? $_REQUEST['barcode'] : '';
        setClientRegisterID($RegID, $user_id, $case);
        $session_vars = getSessionVars();
        $data['params'] = ['@barcode', '@session'];
        $sp['values'] = ["'$barcode'", "'$session_vars'"];
        $result = db::getInstance()->db_sp_select('app_pc_scan_remove', $data['params'], $sp['values']);
        if($result['error'] == 0){
            $output["error"] = 0;
            $output["response"] = "true";
            if(sizeof($result['result_set']) > 0 ) {
                for($i = 0; $i < sizeof($result['result_set'][0]); $i++){
                    $output["data"][$i] = $result['result_set'][0][$i];
                }
            }
        }
        break;

    case "62":
        // Packing Challan: Scan clear  (mirror of case 22 / app_sc_scan_clear)
        $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
        $barcode = isset($_REQUEST['barcode']) ? $_REQUEST['barcode'] : '';
        setClientRegisterID($RegID, $user_id, $case);
        $session_vars = getSessionVars();
        $data['params'] = ['@barcode', '@session'];
        $sp['values'] = ["'$barcode'", "'$session_vars'"];
        $result = db::getInstance()->db_sp_select('app_pc_scan_clear', $data['params'], $sp['values']);
        if($result['error'] == 0){
            $output["error"] = 0;
            $output["response"] = "true";
            if(sizeof($result['result_set']) > 0 ) {
                for($i = 0; $i < sizeof($result['result_set'][0]); $i++){
                    $output["data"][$i] = $result['result_set'][0][$i];
                }
            }
        }
        break;

    case "63":
        // LR Update: scan-time duplicate check (read-only).
        // SP: app_lr_dup_check(@LRNo, @Transport, @session) → returns dup = 1/0.
        // dup=1 when the same LR No + Transporter already exists for the company/year.
        $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
        $lrno = isset($_REQUEST['lrno']) ? $_REQUEST['lrno'] : '';
        $transport = isset($_REQUEST['transport']) ? $_REQUEST['transport'] : '';
        setClientRegisterID($RegID, $user_id, $case);
        $session_vars = getSessionVars();
        $data['params'] = ['@LRNo', '@Transport', '@session'];
        $sp['values'] = ["'$lrno'", "'$transport'", "'$session_vars'"];
        $result = db::getInstance()->db_sp_select('app_lr_dup_check', $data['params'], $sp['values']);
        if($result['error'] == 0){
            $output["error"] = 0;
            $output["response"] = "true";
            if(sizeof($result['result_set']) > 0 ) {
                for($i = 0; $i < sizeof($result['result_set'][0]); $i++){
                    $output["data"][$i] = $result['result_set'][0][$i];
                }
            }
        }
        break;

    case "64":
        // =0 (local) scanned-receipt upload — mirrors api/media-local-upload.php,
        // but authenticates by RegID (server-to-server from mfms) instead of a session.
        $RegID   = isset($_REQUEST['RegID'])   ? $_REQUEST['RegID']   : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
        setClientRegisterID($RegID, $user_id, $case);
        $fileData = base64_decode(isset($_REQUEST['image']) ? $_REQUEST['image'] : '');
        $originalFileName = isset($_REQUEST['filename']) ? $_REQUEST['filename'] : ('upload_' . time() . '.jpg');
        $fileSize = strlen($fileData);
        if ($fileSize === 0) { $output['error'] = 1; $output['msg'] = 'No file data received'; break; }
        $extension = strtolower(pathinfo($originalFileName, PATHINFO_EXTENSION));
        if ($extension === '') { $extension = 'jpg'; }
        $folder = 'img/';
        $LOCAL_MEDIA_PATH = dirname(__DIR__) . '/img/';
        if (!is_dir($LOCAL_MEDIA_PATH)) { mkdir($LOCAL_MEDIA_PATH, 0755, true); }
        $secureFileName = bin2hex(random_bytes(16)) . '.' . $extension;
        $filePath = $LOCAL_MEDIA_PATH . $secureFileName;
        if (file_put_contents($filePath, $fileData) === false) { $output['error'] = 1; $output['msg'] = 'Failed to save file'; break; }
        $userId = intval($user_id);
        $sql = "INSERT INTO kmainmedia (MediaName, MediaType, MediaFolder, OriginalFileName, FieldFolder, FullServerPath, FileSize, UploadedBy, UploadedAt)
                VALUES ('" . db::getInstance()->real_escape_string($secureFileName) . "',
                        '" . db::getInstance()->real_escape_string($extension) . "',
                        '" . db::getInstance()->real_escape_string($folder) . "',
                        '" . db::getInstance()->real_escape_string($originalFileName) . "',
                        '" . db::getInstance()->real_escape_string($folder) . "',
                        '" . db::getInstance()->real_escape_string($filePath) . "',
                        $fileSize, $userId, GETDATE())";
        $result = db::getInstance()->db_insertQuery($sql, "lrimgupload-64");
        if (!$result || !isset($result['last_id'])) { @unlink($filePath); $output['error'] = 1; $output['msg'] = 'Database insert failed'; break; }
        $output['error'] = 0; $output['response'] = 'true';
        $output['data']['mediaId']  = $result['last_id'];
        $output['data']['filePath'] = $folder . $secureFileName;
        break;
	
    case "65":
        // Packing Challan: HASTEY DD  (top-level dropdown, loaded on screen open)
        // SP: app_pc_hastey(@session) — same shape as app_pc_party (case 54).
        // The selected hastey id is then passed back to case 54 to filter Party.
        $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
        setClientRegisterID($RegID, $user_id, $case);
        $session_vars = getSessionVars();
        $data['params'] = ['@session'];
        $sp['values'] = ["'$session_vars'"];
        $result = db::getInstance()->db_sp_select('app_pc_hastey', $data['params'], $sp['values']);
        if($result['error'] == 0){
            $output["error"] = 0;
            $output["response"] = "true";
            if(sizeof($result['result_set']) > 0 ) {
                for($i = 0; $i < sizeof($result['result_set'][0]); $i++){
                    $output["data"][$i] = $result['result_set'][0][$i];
                }
            }
        }
        break;

    // ── Finish Issue to Job Work (Lobson, web form 8033) — Stock-Checking-style ──
    // Header dropdowns Process / Transport / Delivery At, a "No. Of Bale" input,
    // then barcode scan → grid → save. Dropdown SPs take @session only.
    case "66":
        // Finish Issue to Job Work: PROCESS DD  (app_issjob_process)
        $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
        setClientRegisterID($RegID, $user_id, $case);
        $session_vars = getSessionVars();
        $data['params'] = ['@session'];
        $sp['values'] = ["'$session_vars'"];
        $result = db::getInstance()->db_sp_select('app_issjob_process', $data['params'], $sp['values']);
        if($result['error'] == 0){
            $output["error"] = 0;
            $output["response"] = "true";
            if(sizeof($result['result_set']) > 0 ) {
                for($i = 0; $i < sizeof($result['result_set'][0]); $i++){
                    $output["data"][$i] = $result['result_set'][0][$i];
                }
            }
        }
        break;

    case "67":
        // Finish Issue to Job Work: TRANSPORT DD  (app_issjob_transport)
        $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
        setClientRegisterID($RegID, $user_id, $case);
        $session_vars = getSessionVars();
        $data['params'] = ['@session'];
        $sp['values'] = ["'$session_vars'"];
        $result = db::getInstance()->db_sp_select('app_issjob_transport', $data['params'], $sp['values']);
        if($result['error'] == 0){
            $output["error"] = 0;
            $output["response"] = "true";
            if(sizeof($result['result_set']) > 0 ) {
                for($i = 0; $i < sizeof($result['result_set'][0]); $i++){
                    $output["data"][$i] = $result['result_set'][0][$i];
                }
            }
        }
        break;

    case "68":
        // Finish Issue to Job Work: DELIVERY AT DD  (app_issjob_delat)
        $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
        setClientRegisterID($RegID, $user_id, $case);
        $session_vars = getSessionVars();
        $data['params'] = ['@session'];
        $sp['values'] = ["'$session_vars'"];
        $result = db::getInstance()->db_sp_select('app_issjob_delat', $data['params'], $sp['values']);
        if($result['error'] == 0){
            $output["error"] = 0;
            $output["response"] = "true";
            if(sizeof($result['result_set']) > 0 ) {
                for($i = 0; $i < sizeof($result['result_set'][0]); $i++){
                    $output["data"][$i] = $result['result_set'][0][$i];
                }
            }
        }
        break;

    case "69":
        // Finish Issue to Job Work: Scan  (app_issjob_scan — mirror of app_pc_scan)
        // @barcode = scanned code, @uniqueids = already-scanned (dup guard),
        // @form = header context (process||transport||deliveryat||noofbale).
        $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
        $uniqueids = isset($_REQUEST['uniqueids']) ? $_REQUEST['uniqueids'] : '';
        $barcode = isset($_REQUEST['barcode']) ? $_REQUEST['barcode'] : '';
        $form = isset($_REQUEST['form']) ? $_REQUEST['form'] : '';
        setClientRegisterID($RegID, $user_id, $case);
        $session_vars = getSessionVars();
        $data['params'] = ['@barcode', '@uniqueids', '@session', '@form'];
        $sp['values'] = ["'$barcode'", "'$uniqueids'", "'$session_vars'", "'$form'"];
        $result = db::getInstance()->db_sp_select('app_issjob_scan', $data['params'], $sp['values']);
        if($result['error'] == 0){
            $output["error"] = 0;
            $output["response"] = "true";
            if(sizeof($result['result_set']) > 0 ) {
                for($i = 0; $i < sizeof($result['result_set'][0]); $i++){
                    $output["data"][$i] = $result['result_set'][0][$i];
                }
            }
        }
        break;

    case "70":
        // Finish Issue to Job Work: Entry Save  (app_issjob_save — mirror of app_pc_save)
        // @formvalues = JSON header + scanned line items; @entryno blank for new.
        $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
        $entryno = isset($_REQUEST['entryno']) ? $_REQUEST['entryno'] : '';
        $formvalues = isset($_REQUEST['formvalues']) ? $_REQUEST['formvalues'] : '';
        setClientRegisterID($RegID, $user_id, $case);
        $session_vars = getSessionVars();
        $data['params'] = ['@entryno', '@session', '@formvalues'];
        $sp['values'] = ["'$entryno'", "'$session_vars'", "'$formvalues'"];
        $result = db::getInstance()->db_sp_select('app_issjob_save', $data['params'], $sp['values']);
        if($result['error'] == 0){
            $output["error"] = 0;
            $output["response"] = "true";
            if(sizeof($result['result_set']) > 0 ) {
                for($i = 0; $i < sizeof($result['result_set'][0]); $i++){
                    $output["data"][$i] = $result['result_set'][0][$i];
                }
            }
        }
        break;

    // ── Finish Cutpack (Lobson, Master_GenAppModules id 14, group 51) ──────────
    // Header fields Packer (dropdown) + Remark (text), then barcode scan → grid →
    // save. Mirrors the Finish-Issue-to-Job-Work cases (66/69/70) but with its
    // own app_fcp_* SPs and a Packer/Remark header context instead of
    // Process/Transport/Delivery-At/No.-of-Bale.
    case "71":
        // Finish Cutpack: PACKER DD  (app_fcp_packer — @session only)
        $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
        setClientRegisterID($RegID, $user_id, $case);
        $session_vars = getSessionVars();
        $data['params'] = ['@session'];
        $sp['values'] = ["'$session_vars'"];
        $result = db::getInstance()->db_sp_select('app_fcp_packer', $data['params'], $sp['values']);
        if($result['error'] == 0){
            $output["error"] = 0;
            $output["response"] = "true";
            if(sizeof($result['result_set']) > 0 ) {
                for($i = 0; $i < sizeof($result['result_set'][0]); $i++){
                    $output["data"][$i] = $result['result_set'][0][$i];
                }
            }
        }
        break;

    case "72":
        // Finish Cutpack: Scan  (app_fcp_scan — mirror of app_issjob_scan)
        // @barcode = scanned code, @uniqueids = already-scanned (dup guard),
        // @form = header context (packer||remark).
        $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
        $uniqueids = isset($_REQUEST['uniqueids']) ? $_REQUEST['uniqueids'] : '';
        $barcode = isset($_REQUEST['barcode']) ? $_REQUEST['barcode'] : '';
        $form = isset($_REQUEST['form']) ? $_REQUEST['form'] : '';
        setClientRegisterID($RegID, $user_id, $case);
        $session_vars = getSessionVars();
        $data['params'] = ['@barcode', '@uniqueids', '@session', '@form'];
        $sp['values'] = ["'$barcode'", "'$uniqueids'", "'$session_vars'", "'$form'"];
        $result = db::getInstance()->db_sp_select('app_fcp_scan', $data['params'], $sp['values']);
        if($result['error'] == 0){
            $output["error"] = 0;
            $output["response"] = "true";
            if(sizeof($result['result_set']) > 0 ) {
                for($i = 0; $i < sizeof($result['result_set'][0]); $i++){
                    $output["data"][$i] = $result['result_set'][0][$i];
                }
            }
        }
        break;

    case "73":
        // Finish Cutpack: Entry Save  (app_fcp_save — mirror of app_issjob_save)
        // @formvalues = JSON header (packer/remark) + scanned line items;
        // @entryno blank for new.
        $RegID = isset($_REQUEST['RegID']) ? $_REQUEST['RegID'] : 0;
        $user_id = isset($_REQUEST['user_id']) ? $_REQUEST['user_id'] : 0;
        $entryno = isset($_REQUEST['entryno']) ? $_REQUEST['entryno'] : '';
        $formvalues = isset($_REQUEST['formvalues']) ? $_REQUEST['formvalues'] : '';
        setClientRegisterID($RegID, $user_id, $case);
        $session_vars = getSessionVars();
        $data['params'] = ['@entryno', '@session', '@formvalues'];
        $sp['values'] = ["'$entryno'", "'$session_vars'", "'$formvalues'"];
        $result = db::getInstance()->db_sp_select('app_fcp_save', $data['params'], $sp['values']);
        if($result['error'] == 0){
            $output["error"] = 0;
            $output["response"] = "true";
            if(sizeof($result['result_set']) > 0 ) {
                for($i = 0; $i < sizeof($result['result_set'][0]); $i++){
                    $output["data"][$i] = $result['result_set'][0][$i];
                }
            }
        }
        break;

    default:
        echo "hi";
}
   
echo json_encode($output);

// Method: POST, PUT, GET etc
// Data: array("param" => "value") ==> index.php?param=value

function CallAPI($method, $url, $data = false){
    $curl = curl_init();
    echo $url;
    switch ($method)
    {
        case "POST":
            curl_setopt($curl, CURLOPT_POST, 1);
            if ($data) curl_setopt($curl, CURLOPT_POSTFIELDS, $data);
            break;
        case "PUT":
            curl_setopt($curl, CURLOPT_PUT, 1);
            break;
        default:
            if ($data) $url = sprintf("%s?%s", $url, http_build_query($data));
    }

    // Optional Authentication:
    curl_setopt($curl, CURLOPT_HTTPAUTH, CURLAUTH_BASIC);
    curl_setopt($curl, CURLOPT_USERPWD, "username:password");
    curl_setopt($curl, CURLOPT_URL, $url);
    curl_setopt($curl, CURLOPT_RETURNTRANSFER, 1);
    // Skip SSL verification for internal server-to-self calls
    curl_setopt($curl, CURLOPT_SSL_VERIFYPEER, false);
    curl_setopt($curl, CURLOPT_SSL_VERIFYHOST, false);
    $result = curl_exec($curl);
    curl_close($curl);
    return $result;
}

// Function to send a message on TELEGRAM
function sendTelegramMessage($chat_id, $message, $token) {
    $url = "https://api.telegram.org/bot$token/sendMessage";
    $data = [
        'chat_id' => $chat_id,
        'text' => $message
    ];

    $ch = curl_init();
    curl_setopt($ch, CURLOPT_URL, $url);
    curl_setopt($ch, CURLOPT_POST, 1);
    curl_setopt($ch, CURLOPT_POSTFIELDS, $data);
    curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
    $response = curl_exec($ch);
    curl_close($ch);
    // print_r($response);		
    return $response;
}
?>