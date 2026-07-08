<?php
require_once ('dbClass.php');
$k_head_title = 'Page Role Access';
$k_head_keywords ='Page Role Access';
$k_head_desc ='';
$k_head_author ='KreonSolutions.com';
$k_page_title ='Page Role Access';

//$k_debug = 1;
$editID = isset($_POST['editID']) ? $_POST['editID'] : 0;
$viewpage = isset($_GET['view']) ? $_GET['view'] : 0;
$viewID = isset($_POST['viewID']) ? $_POST['viewID'] : 0;
$group_id = isset ($_SESSION['group_id']) ? $_SESSION['group_id'] : 0;

$val = "";
if((int)$editID > 0){
	$sql="SELECT * FROM pagerolemaster where RoleId = " . $editID;
	$result = db::getInstanceMaster()->db_select($sql);	
	for($i = 0; $i < $result['num_rows']; $i++){
		$val = $result['result_set'][$i]['Label'];
	}
}

?>

<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/ag-grid-community/styles/ag-theme-alpine.css">
<script src="https://cdn.jsdelivr.net/npm/ag-grid-enterprise@33.2.1/dist/ag-grid-enterprise.js?t=55198984654"></script>

<style>
	/* #14 - Compact custom checkboxes */
	input[type="checkbox"] {
		width: 13px;
		height: 13px;
		cursor: pointer;
		accent-color: #2a5298;
		margin: 0;
		vertical-align: middle;
	}

	input[type="checkbox"]:focus-visible {
		outline: 2px solid #2a5298;
		outline-offset: 2px;
	}

	.scrollable-table {
		width: 100%;
		border-collapse: collapse;
	}

	.scrollable-table thead {
		background: #f1f1f1;
		display: table-header-group;
	}

	.scrollable-table tbody {
		display: block;
		max-height: 200px;
		overflow-y: auto;
	}

	.scrollable-table tr {
		display: table;
		width: 100%;
		table-layout: fixed;
	}

	/* Compact ag-grid rows */
	.ag-theme-alpine .ag-row {
		height: 24px !important;
	}
	.ag-theme-alpine .ag-cell {
		line-height: 24px !important;
		padding-top: 0 !important;
		padding-bottom: 0 !important;
	}
	.ag-theme-alpine .ag-header-cell {
		padding-top: 2px !important;
		padding-bottom: 2px !important;
	}

	/* #6 - Row hover highlight */
	.ag-theme-alpine .ag-row:hover {
		background-color: #e8f0fe !important;
	}

	/* Alternate row shading */
	.ag-theme-alpine .ag-row-odd {
		background-color: #f7f9fc !important;
	}
	.ag-theme-alpine .ag-row-even {
		background-color: #ffffff !important;
	}

	/* #7 - Sticky action buttons */
	.sticky-actions {
		position: sticky;
		bottom: 0;
		background: #fff;
		padding: 12px 0;
		border-top: 2px solid #ddd;
		z-index: 10;
		margin-top: 10px;
	}

	/* #1 - Loading spinner overlay */
	.grid-loading-overlay {
		display: flex;
		align-items: center;
		justify-content: center;
		position: absolute;
		top: 0;
		left: 0;
		right: 0;
		bottom: 0;
		background: rgba(255,255,255,0.85);
		z-index: 20;
		font-size: 14px;
		color: #555;
	}
	.grid-loading-overlay .spinner {
		display: inline-block;
		width: 22px;
		height: 22px;
		border: 3px solid #ddd;
		border-top-color: #2a5298;
		border-radius: 50%;
		animation: spin 0.7s linear infinite;
		margin-right: 10px;
	}
	@keyframes spin {
		to { transform: rotate(360deg); }
	}

	/* #10 - Collapsible sections */
	.section-toggle {
		cursor: pointer;
		user-select: none;
		display: flex;
		align-items: center;
		justify-content: space-between;
	}
	.section-toggle .toggle-icon {
		transition: transform 0.2s;
		font-size: 12px;
	}
	.section-toggle.collapsed .toggle-icon {
		transform: rotate(-90deg);
	}

	/* #13 - Role name inline validation */
	.field-error {
		border-color: #d9534f !important;
		box-shadow: 0 0 0 1px #d9534f !important;
	}
	.field-error-msg {
		color: #d9534f;
		font-size: 12px;
		margin-top: 3px;
		display: none;
	}

	/* #4 - Filter hint on group column */
	.filter-hint {
		font-size: 11px;
		color: #888;
		font-weight: normal;
		margin-left: 6px;
	}

	/* #15 - Better contrast for grid */
	.ag-theme-alpine .ag-header-cell-label {
		font-weight: 600;
		color: #333;
	}

	/* #5 - Column header checkbox style */
	.header-select-all {
		display: flex;
		flex-direction: column;
		align-items: center;
		gap: 2px;
		line-height: 1.2;
	}
	.header-select-all label {
		font-size: 11px;
		margin: 0;
		cursor: pointer;
		font-weight: 600;
		color: #333;
	}
</style>

<script>
	let gridApi;
	let formDirty = false;

	// #11 - Track unsaved changes
	function markFormDirty() {
		formDirty = true;
	}
	window.addEventListener('beforeunload', function(e) {
		if (formDirty) {
			e.preventDefault();
			e.returnValue = '';
		}
	});

	// #10 - Collapsible sections
	function toggleSection(bodyId, toggleEl) {
		const body = document.getElementById(bodyId);
		if (!body) return;
		const isHidden = body.style.display === 'none';
		body.style.display = isHidden ? '' : 'none';
		toggleEl.classList.toggle('collapsed', !isHidden);
	}

	// #5 - Header checkbox component for column-level select all
	class HeaderCheckbox {
		init(params) {
			this.params = params;
			this.perm = params.column.getColId();
			this.eGui = document.createElement('div');
			this.eGui.classList.add('header-select-all');

			const checkbox = document.createElement('input');
			checkbox.type = 'checkbox';
			checkbox.tabIndex = 0;
			checkbox.setAttribute('aria-label', 'Select all ' + params.displayName);
			this.checkbox = checkbox;

			const label = document.createElement('label');
			label.textContent = params.displayName;
			label.addEventListener('click', () => { checkbox.click(); });

			this.eGui.appendChild(checkbox);
			this.eGui.appendChild(label);

			checkbox.addEventListener('change', () => {
				const value = checkbox.checked;
				gridApi.forEachNode(node => {
					if (!node.data) return;
					if (node.data.isTemplate && templateDisabledPerms.includes(this.perm)) return;
					if (!node.data.isTemplate && pageDisabledPerms.includes(this.perm)) return;
					node.setDataValue(this.perm, value);
				});
				gridApi.refreshCells({ force: true });
				markFormDirty();
			});
		}
		getGui() { return this.eGui; }
		destroy() {}
	}

	const columnDefs = [
		{
		headerName: 'All',
		field: 'SelectAll',
		width: 55,
		cellRenderer: params => selectAllRenderer(params)
		},
		{
		headerName: 'Add',
		field: 'AddBtn',
		width: 65,
		headerComponent: HeaderCheckbox,
		cellRenderer: params => checkboxRenderer(params, 'AddBtn')
		},
		{
		headerName: 'Edit',
		field: 'EditBtn',
		width: 65,
		headerComponent: HeaderCheckbox,
		cellRenderer: params => checkboxRenderer(params, 'EditBtn')
		},
		{
		headerName: 'Delete',
		field: 'DeleteBtn',
		width: 65,
		headerComponent: HeaderCheckbox,
		cellRenderer: params => checkboxRenderer(params, 'DeleteBtn')
		},
		{
		headerName: 'List',
		field: 'ListView',
		width: 55,
		headerComponent: HeaderCheckbox,
		cellRenderer: params => checkboxRenderer(params, 'ListView')
		},
		{
		headerName: 'Barcode',
		field: 'OtherBtn',
		width: 70,
		headerComponent: HeaderCheckbox,
		cellRenderer: params => checkboxRenderer(params, 'OtherBtn')
		},
		{
		headerName: 'Eway',
		field: 'EwayBillBtn',
		width: 60,
		headerComponent: HeaderCheckbox,
		cellRenderer: params => checkboxRenderer(params, 'EwayBillBtn')
		},
		{
		headerName: 'Einv',
		field: 'EinvoiceBtn',
		width: 55,
		headerComponent: HeaderCheckbox,
		cellRenderer: params => checkboxRenderer(params, 'EinvoiceBtn')
		},
		{
		headerName: 'Pdf',
		field: 'PdfReportBtn',
		width: 50,
		headerComponent: HeaderCheckbox,
		cellRenderer: params => checkboxRenderer(params, 'PdfReportBtn')
		},
		{
		headerName: 'Grid',
		field: 'GridReportBtn',
		width: 55,
		headerComponent: HeaderCheckbox,
		cellRenderer: params => checkboxRenderer(params, 'GridReportBtn')
		},
		{
		headerName: 'Template',
		field: 'TemplateAccess',
		width: 80,
		headerComponent: HeaderCheckbox,
		cellRenderer: params => checkboxRenderer(params, 'TemplateAccess')
		},
		{
		field:'Level1',
		hide: true,
		},
		{
		field:'Level2',
		hide: true,
		},
		{
		field:'Level3',
		hide: true,
		},
		{
		field:'isTemplate',
		hide: true,
		},
		{
		field:'TemplateID',
		hide: true,
		},
	];

	const myTheme = agGrid.themeQuartz.withParams({
		accentColor: "#2a5298",
			backgroundColor: "#ffffff",
			borderRadius: 3,
			browserColorScheme: "light",
			columnBorder: true,
			fontFamily: {
				googleFont: "Roboto"
			},
			fontSize: 12,
			foregroundColor: "#333333",
			headerFontSize: 12,
			headerBackgroundColor: "#f5f7fa",
			oddRowBackgroundColor: "#f7f9fc",
			spacing: 0,
			wrapperBorderRadius: 5,
			rowVerticalPaddingScale: 0.4,
	});

	const gridOptions = {
		columnDefs,
		theme: myTheme,
		rowData: [],
		rowHeight: 24,
		headerHeight: 32,
		getRowId: params =>`${params.data.Level1}`,
		treeData: true,
		animateRows: true,
		groupDefaultExpanded: -1,
		treeDataParentIdField: 'parentId',
		autoGroupColumnDef: {
			// headerName: 'Module',
			// headerComponent: SearchHeader,
			// filter: "agTextColumnFilter",
			filter: 'agMultiColumnFilter',
			filterValueGetter: (params) => {
				return params.data.module;
			},
			// filter: true,
			width: 250,
			cellRendererParams: {
				suppressCount: true,
				innerRenderer: (params) => {
					return params.data?.module ?? '';
				}
			}
		},
		defaultColDef: {
		resizable: false,
		suppressKeyboardEvent: (params) => {
			const key = params.event.key;
			if (key === ' ' || key === 'Enter') {
				const checkbox = params.event.target;
				if (checkbox && checkbox.type === 'checkbox') {
					return true; // suppress grid handling, let checkbox handle it
				}
			}
			return false;
		}
		},
		onGridReady: function () {
		console.log("✅ Grid is ready. Loading data...");
		loadData(); // ← This will now be called properly
		}
	};


	// Columns not applicable to template rows (all page-level perms)
	const templateDisabledPerms = ['AddBtn', 'EditBtn', 'DeleteBtn', 'ListView', 'OtherBtn', 'EwayBillBtn', 'EinvoiceBtn', 'PdfReportBtn', 'GridReportBtn'];
	// TemplateAccess column only applies to template rows
	const pageDisabledPerms = ['TemplateAccess'];

	function selectAllRenderer(params) {
		if (!params.node || !params.data) {
			return document.createTextNode('');
		}

		const isTemplate = params.data.isTemplate;
		const applicablePerms = isTemplate
			? ['TemplateAccess']
			: templateDisabledPerms;

		const allChecked = applicablePerms.every(p => params.data?.[p]);

		const input = document.createElement('input');
		input.type = 'checkbox';
		input.checked = allChecked;
		input.tabIndex = 0;

		const moduleName = params.data?.module ?? '';
		input.setAttribute('aria-label', 'Select all permissions for ' + moduleName);

		input.addEventListener('change', () => {
			const value = input.checked;
			applicablePerms.forEach(p => {
				if (params.node?.setDataValue) {
					params.node.setDataValue(p, value);
				}
				propagateToChildren(params.node, p, value);
				propagateToParent(params.node, p);
			});
			markFormDirty();
		});

		input.addEventListener('keydown', (e) => {
			if (e.key === 'Enter' || e.key === ' ') {
				e.preventDefault();
				e.stopPropagation();
				input.checked = !input.checked;
				input.dispatchEvent(new Event('change'));
			}
		});

		return input;
	}

	function checkboxRenderer(params, perm) {
		if (!params.node || !params.data) {
		return document.createTextNode(''); // safe fallback
		}

		// For template rows, hide all page-level permission columns
		if (params.data.isTemplate && templateDisabledPerms.includes(perm)) {
			return document.createTextNode('');
		}

		// For non-template (page) rows, hide the TemplateAccess column
		if (!params.data.isTemplate && pageDisabledPerms.includes(perm)) {
			return document.createTextNode('');
		}

		const isChecked = params.data?.[perm] ?? false;
		const input = document.createElement('input');
		input.type = 'checkbox';
		input.checked = isChecked;
		input.tabIndex = 0;

		const moduleName = params.data?.module ?? '';
		input.setAttribute('aria-label', perm + ' permission for ' + moduleName);

		// Force update if stale
		setTimeout(() => {
		input.checked = isChecked;
		}, 0);

		function toggleCheckbox() {
			const value = input.checked;

			// Set value on current node
			if (params.node?.setDataValue) {
				params.node.setDataValue(perm, value);
			}

			// Propagate to children
			propagateToChildren(params.node, perm, value);

			// Propagate to parent
			propagateToParent(params.node, perm);

			markFormDirty();
		}

		input.addEventListener('change', toggleCheckbox);

		input.addEventListener('keydown', (e) => {
			if (e.key === 'Enter' || e.key === ' ') {
				e.preventDefault();
				e.stopPropagation();
				input.checked = !input.checked;
				toggleCheckbox();
			}
		});

		return input;
	}

	function propagateToChildren(node, perm, value) {
		if (!node.childrenAfterGroup) return;

		node.childrenAfterGroup.forEach(child => {
		if (child.setDataValue) {
			child.setDataValue(perm, value);
			// recurse for deeper children
			propagateToChildren(child, perm, value);
		}
		});
	}

	function propagateToParent(node, perm) {
		const parent = node.parent;
		if (!parent || !parent.setDataValue || !parent.childrenAfterGroup) return;

		const allChecked = parent.childrenAfterGroup.every(child => child.data?.[perm]);
		const anyChecked = parent.childrenAfterGroup.some(child => child.data?.[perm]);

		parent.setDataValue(perm, anyChecked); // If at least one child checked, set true
		if (!anyChecked) {
			parent.setDataValue(perm, false); // uncheck parent if none are checked
		}

		// continue up the tree
		propagateToParent(parent, perm);
	}


	function showGridLoading(show) {
		const overlay = document.getElementById('gridLoadingOverlay');
		if (overlay) overlay.style.display = show ? 'flex' : 'none';
	}

	async function loadData() {
		try {
		showGridLoading(true);
		const response = await fetch('menus_loader.php', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ roleId:<?php echo $editID; ?>, group_id:<?php echo $group_id; ?> })
		});

		console.log("Response object:", response);
		const text = await response.text();

		const rawData = JSON.parse(text);
		console.log("Parsed JSON:", rawData);

		const flatModules = rawData.map(row => ({
			module: row.isTemplate
				? row.displayname1
				: row.displayname1 + (row.child_count && !row.isGroupHeader ? ` (${row.child_count})` : ''),
			parentId: row.parent1 || null,
			AddBtn: row.AddBtn === "1" || row.AddBtn === 1 ? true : false,
			EditBtn: row.EditBtn === "1" || row.EditBtn === 1 ? true : false,
			DeleteBtn: row.DeleteBtn === "1" || row.DeleteBtn === 1 ? true : false,
			ListView: row.ListView === "1" || row.ListView === 1 ? true : false,
			OtherBtn: row.OtherBtn === "1" || row.OtherBtn === 1 ? true : false,
			EwayBillBtn: row.EwayBillBtn === "1" || row.EwayBillBtn === 1 ? true : false,
			EinvoiceBtn: row.EinvoiceBtn === "1" || row.EinvoiceBtn === 1 ? true : false,
			PdfReportBtn: row.PdfReportBtn === "1" || row.PdfReportBtn === 1 ? true : false,
			GridReportBtn: row.GridReportBtn === "1" || row.GridReportBtn === 1 ? true : false,
			TemplateAccess: row.TemplateAccess === "1" || row.TemplateAccess === 1 ? true : false,
			Level1: row.Level1,
			Level2: row.Level2,
			Level3: row.Level3,
			isTemplate: row.isTemplate ? true : false,
			isGroupHeader: row.isGroupHeader ? true : false,
			isNodePage: row.isNodePage ? true : false,
			TemplateID: row.TemplateID || null,
		}));

		console.log(flatModules);
		console.log("loadData load...");

		if (gridApi) {
			gridApi.setGridOption('rowData',flatModules);
			// BUGFIX: Snapshot the original TemplateAccess state so that on
			// submit we send ONLY the deltas the admin actually toggled.
			// This prevents template role mappings from being silently
			// deleted by grid-render quirks, UNION duplicates from
			// menus_loader.php, or stale state. Untouched templates must
			// never reach the server.
			window._originalTemplateAccess = {};
			flatModules.forEach(r => {
				if (r.isTemplate && r.TemplateID != null) {
					window._originalTemplateAccess[r.TemplateID] = !!r.TemplateAccess;
				}
			});
			setTimeout(() => {
				gridApi.refreshCells({ force: true });
				gridApi.autoSizeAllColumns();
				showGridLoading(false);
			}, 100);
		} else {
			console.error("gridOptions.api is not ready yet.");
			showGridLoading(false);
		}
		} catch (error) {
		console.error("Error fetching or parsing data:", error);
		showGridLoading(false);
		}
	}


	document.addEventListener('DOMContentLoaded', function () {
		const gridDiv = document.getElementById('myGrid');
		gridApi = agGrid.createGrid(gridDiv, gridOptions);

		// Mark dirty on any form input change
		document.querySelectorAll('#rightsForm input[type="checkbox"], #rightsForm select').forEach(el => {
			el.addEventListener('change', markFormDirty);
		});
	});

	// function saveRights() {
	// 	const rights = [];
	// 	gridApi.forEachNode(node => {
	// 	const { id, module, AddBtn, EditBtn, DeleteBtn, ListView, OtherBtn, Level1, Level2, Level3 } = node.data;
	// 	rights.push({ id, module, AddBtn, EditBtn, DeleteBtn, ListView, OtherBtn, Level1, Level2, Level3 });
	// 	});
	// 	console.log('Saved Rights:', rights);
	// 	// alert("Rights saved to console (F12 to view).");

	// 	fetch('save_rights.php', {
	// 	method: 'POST',
	// 	headers: { 'Content-Type': 'application/json' },
	// 	body: JSON.stringify(rights),
	// 	})
	// 	.then(res => res.json())
	// 	.then(data => {
	// 		console.log('Server Response:', data);
	// 		alert('Rights saved to database.');
	// 	})
	// 	.catch(err => {
	// 		console.error('Error saving rights:', err);
	// 		alert('Failed to save rights.');
	// 	});
	// }

	document.addEventListener("DOMContentLoaded", function () {
	const form = document.getElementById('rightsForm');
	if (!form) {
		console.error("Form with ID 'rightsForm' not found.");
		return;
	}

	form.addEventListener('submit', function (e) {
		e.preventDefault();

		// #13 - Validate role name
		const labelInput = document.getElementById('Label');
		const errorMsg = document.getElementById('labelError');
		if (!labelInput.value.trim()) {
			labelInput.classList.add('field-error');
			if (errorMsg) errorMsg.style.display = 'block';
			labelInput.focus();
			return;
		} else {
			labelInput.classList.remove('field-error');
			if (errorMsg) errorMsg.style.display = 'none';
		}

		// #12 - Disable submit button to prevent double submission
		const submitBtn = document.getElementById('submitBtn');
		if (submitBtn) {
			submitBtn.disabled = true;
			submitBtn.value = 'Saving...';
		}

		const rights = [];
		const templateRights = [];
		const seenTemplates = new Set();
		const originalMap = window._originalTemplateAccess || {};
		gridApi.forEachNode(node => {
			const d = node.data;
			if (!d) return; // skip synthetic group rows (null data nodes)
			if (d.isTemplate) {
				// BUGFIX: delta-based submit. Only send templates the user
				// actually toggled. Dedupe by TemplateID in case the grid
				// has UNION duplicates from menus_loader.php.
				if (d.TemplateID == null || seenTemplates.has(d.TemplateID)) return;
				seenTemplates.add(d.TemplateID);
				const original = !!originalMap[d.TemplateID];
				const current  = !!d.TemplateAccess;
				if (original === current) return; // unchanged → do NOT send
				templateRights.push({
					TemplateID: d.TemplateID,
					Action: current ? 'GRANT' : 'REVOKE'
				});
			} else {
				// Skip group-header sentinel rows (e.g. the "Node Pages" section label)
				if (d.isGroupHeader) return;
				const { module, AddBtn, EditBtn, DeleteBtn, ListView, OtherBtn, EwayBillBtn, EinvoiceBtn, PdfReportBtn, GridReportBtn, Level1, Level2, Level3 } = d;
				rights.push({ module, AddBtn, EditBtn, DeleteBtn, ListView, OtherBtn, EwayBillBtn, EinvoiceBtn, PdfReportBtn, GridReportBtn, Level1, Level2, Level3 });
			}
		});

		document.getElementById('rightsJson').value = JSON.stringify(rights);
		document.getElementById('templateRightsJson').value = JSON.stringify(templateRights);

		// #11 - Clear dirty flag before submit
		formDirty = false;
		this.submit();
	});
});

  
</script>


<?php
include 'k_files/k_header.php';
$k_head_include = '
		<link rel="stylesheet" href="assets/vendor/select2/css/select2.css" />
		<link rel="stylesheet" href="assets/vendor/select2-bootstrap-theme/select2-bootstrap.min.css" />
		<link rel="stylesheet" href="assets/vendor/bootstrap-multiselect/bootstrap-multiselect.css" />
		
		
		<style>
			html, body {
				height: 100%;
				margin: 0;
				font-family: Arial, sans-serif;
			}
			/* #8 - Responsive grid height */
			.grid-wrapper {
				position: relative;
			}
			.ag-theme-alpine {
				height: calc(100vh - 420px);
				min-height: 300px;
				max-height: 700px;
				width: 100%;
			}
		</style>
';


?>	
<!-- <script>
    $(document).ready(function() {
        $('#addAll').change(function() {
            if(this.checked) {
                var returnVal = confirm("Are you sure?");
                $(this).prop("checked", returnVal);
                if(returnVal)   $('.ch_add').prop('checked', true);
            }else{
                $('.ch_add').prop('checked', false);
            }     
        });
        $('#editAll').change(function() {
            if(this.checked) {
                var returnVal = confirm("Are you sure?");
                $(this).prop("checked", returnVal);
                if(returnVal)   $('.ch_edit').prop('checked', true);
            }else{
                $('.ch_edit').prop('checked', false);
            }     
        });
        $('#delAll').change(function() {
            if(this.checked) {
                var returnVal = confirm("Are you sure?");
                $(this).prop("checked", returnVal);
                if(returnVal)   $('.ch_delete').prop('checked', true);
            }else{
                $('.ch_delete').prop('checked', false);
            }     
        });
        $('#listAll').change(function() {
            if(this.checked) {
                var returnVal = confirm("Are you sure?");
                $(this).prop("checked", returnVal);
                if(returnVal)   $('.ch_listview').prop('checked', true);
            }else{
                $('.ch_listview').prop('checked', false);
            }     
        });
        $('#otherAll').change(function() {
            if(this.checked) {
                var returnVal = confirm("Are you sure?");
                $(this).prop("checked", returnVal);
                if(returnVal)   $('.ch_other').prop('checked', true);
            }else{
                $('.ch_other').prop('checked', false);
            }     
        });
        
    });

</script> -->






<meta http-equiv="Content-Type" content="text/html; charset=utf-8">
<section class="panel">
	<header class="panel-heading">
		<h2 class="panel-title">Page Role Access</h2>
	</header>
<div class="panel-body">
	
	<div class="col-md-12">
		<form class="form-bordered" id="rightsForm" method="post" action="PageRoleAccessdb.php" enctype="multipart/form-data">
			<div class="row">
				<div class="col-md-8">
			
				<div class="col-md-4"><label>Role Name <span class="required">*</span></label>
						<input required="" class="form-control dyn1" value="<?php echo $val; ?>" type="text" name="Label" id="Label" oninput="this.classList.remove('field-error'); document.getElementById('labelError').style.display='none'; markFormDirty();" />
						<div id="labelError" class="field-error-msg">Role name is required.</div>
					</div>
				</div>
			</div>
			
			<hr/>

			<div class="row" style="margin-bottom:20px;">
				<div class="col-md-6"  >
					<table class="table table-bordered table-striped mb-none scrollable-table"  >
						<thead class=" thead-light">
							<tr>
								<th style="width:60px" width="60">
									<span class="section-toggle" onclick="toggleSection('companyBody', this)">
										Company <span class="toggle-icon">&#9660;</span>
									</span>
								</th>
							</tr>
						</thead>
						<tbody id="companyBody">	
						<?php 
							$sql1="Select CONCAT(AiCompany.Label,' - ', AiDivision.Label, ' - ', AiReg.Year) as Name,AiReg.ID From AiReg 
							LEFT JOIN AiCompany ON AiReg.CompanyID = AiCompany.ID 
							LEFT JOIN AiGroup ON AiCompany.GroupID = AiGroup.ID
							LEFT JOIN AiDivision ON AiReg.DivisionID = AiDivision.ID
							WHERE AiGroup.ID = '".$group_id."'";
							$result1 = db::getInstanceMaster()->db_select($sql1);	
							// print_r($result1);
							for($i = 0; $i < $result1['num_rows']; $i++){
								$regId 		= $result1['result_set'][$i]['ID'];
								$groupName 	= $result1['result_set'][$i]['Name'];

							
								if((int)$editID > 0){
									$sql2 = "SELECT * FROM CompanyRoleAccess where RoleID = " . $editID . " AND RegID = " . $regId;
									$result2 = db::getInstanceMaster()->db_select($sql2);
								
									if(count($result2['result_set']) > 0){
										$checked = 1;
									}else{
										$checked = 0;
									}
									
								}
								?>
								<tr>
									<td><input type="checkbox" id="regId" name="regId[]" value="<?php echo $regId; ?>" <?php echo ($checked==1 ? 'checked' : '');?> />&nbsp;&nbsp;<?php echo $groupName;?></td>
									
								</tr>
								<?php
							}
						
							?>
						</tbody>
					</table>
					<br />
					<table class="table table-bordered table-striped mb-none scrollable-table">
						<thead class="thead-light">
							<tr>
								<th style="width:60px" width="60">
									<span class="section-toggle" onclick="toggleSection('appModuleBody', this)">
										App Module Access <span class="toggle-icon">&#9660;</span>
									</span>
								</th>
							</tr>
						</thead>
						<tbody id="appModuleBody">
						<?php
							// Only show modules that are mapped to this group
							$safeGroupId = intval($group_id);
							$sqlModules = "SELECT g.ID, g.Label FROM master_genappmodules g
								INNER JOIN map_GenAppModule_Group m ON g.ID = m.GenAppModuleID
								WHERE g.isActive = 1 AND m.GroupID = " . $safeGroupId . "
								ORDER BY g.Label";
							$resultModules = db::getInstanceMaster()->db_select($sqlModules);

							if($resultModules['num_rows'] > 0){
								for($i = 0; $i < $resultModules['num_rows']; $i++){
									$moduleId = $resultModules['result_set'][$i]['ID'];
									$moduleName = $resultModules['result_set'][$i]['Label'];
									?>
									<tr>
										<td><input type="checkbox" name="moduleId[]" value="<?php echo $moduleId; ?>" checked />&nbsp;&nbsp;<?php echo htmlspecialchars($moduleName); ?></td>
									</tr>
									<?php
								}
							} else {
								?>
								<tr>
									<td>No modules available.</td>
								</tr>
								<?php
							}
						?>
						</tbody>
					</table>
				</div>

				<div class="col-md-6" >
					<table class="table table-bordered table-striped mb-none scrollable-table" >
						<thead class=" thead-light">
							<tr>
								<th style="width:60px" width="60">
									<span class="section-toggle" onclick="toggleSection('geoBody', this)">
										Geo Locking <span class="toggle-icon">&#9660;</span>
									</span>
									(<a href="geoLocking.php?view=1">Add IP Address</a>)
								</th>
							</tr>
						</thead>
						<tbody id="geoBody">	
						<?php 
							$sql1="select * from geoLockings WHERE isActive = 1 AND GroupID = '".$group_id."'";
							$result1 = db::getInstanceMaster()->db_select($sql1);	
							// print_r($result1);

							if($result1['num_rows'] > 0){
								for($i = 0; $i < $result1['num_rows']; $i++){
									$ipaddressid = $result1['result_set'][$i]['ID'];
									$name = $result1['result_set'][$i]['Name'];
									$ipv4address = $result1['result_set'][$i]['IPv4Address'];

									if((int)$editID > 0){
										$sql2 = "SELECT * FROM MapRoleIP where RoleID = " . $editID . " AND IPAddressID = " . $ipaddressid;
										$result2 = db::getInstanceMaster()->db_select($sql2);
									
										if(count($result2['result_set']) > 0){
											$checked = 1;
										}else{
											$checked = 0;
										}
										
									}
						
									?>
									<tr>
										<td><input type="checkbox" id="ipAddressId" name="ipAddressId[]" value="<?php echo $ipaddressid; ?>" <?php echo ($checked==1 ? 'checked' : '');?> />&nbsp;&nbsp;<?php echo $name ." (".$ipv4address.")";?> </td>
										
									</tr>
									<?php
								}
							}else{
								?>
								<tr>
									<td> Geo Locking is disabled. If you are a super admin, you can enable it from the <a href="settings.php"> setting. </a></td>
									
								</tr>
								<?php
							}
						
							?>
						</tbody>
					</table>

					<br>

					<div class="col-md-10"><label> Geo Locking Department Head</label>
							<select multiple data-plugin-selectTwo name="DepartmentHead[]" id="DepartmentHead" class="form-control populate" >
								<?php
									$sql = 'SELECT ID, Name FROM users where isActive = 1 and GroupID = ' . $_SESSION['group_id'] . ' and ID != '.$_SESSION['user_id'].'  order by ID';
									$result1 = db::getInstanceMaster()->db_select($sql, "L-882");
									// Output the number of rows
									$num_rows = isset($result1['num_rows']) ? $result1['num_rows'] : count($result1['result_set']);

									// 2. If edit mode, get existing selected users
									$selectedUsers = [];
									if ((int)$editID > 0) {
										$sql2 = "SELECT UserID FROM MapGeoLockingHead WHERE RoleID = " . $editID;  // replace with your table
										$result2 = db::getInstanceMaster()->db_select($sql2);
										if (!empty($result2['result_set'])) {
											foreach ($result2['result_set'] as $row) {
												$selectedUsers[] = $row['UserID'];
											}
										}
									}
									// echo "Number of rows in the result set: $num_rows<br>";
									// Loop through the result set and output options
									for ($i = 0; $i < $num_rows; $i++) {
										$id = $result1['result_set'][$i]['ID'];
										$name = $result1['result_set'][$i]['Name'];
										$selected = in_array($id, $selectedUsers) ? 'selected' : '';
										echo '<option class="gridTemplate" value="' . $id . '" ' . $selected . '>' . $name . '</option>';
									}
								?>
							</select>
				    </div>


				</div>

				<div class="col-md-6">
				</div>

			</div>


			<!-- load roles -->
			<input type="hidden" id="rightsJson" name="rightsJson" value="">
			<input type="hidden" id="templateRightsJson" name="templateRightsJson" value="">
			<!-- <div style="width:60px" width="60"></div> -->
			<table class="table table-bordered table-striped mb-none scrollable-table">
				<thead class="thead-light">
					<tr>
						<th style="width:60px" width="60">Web Module Access <span class="filter-hint">(Click column name in grid to filter)</span></th>
					</tr>
				</thead>
			</table>
			<div class="grid-wrapper">
				<div id="gridLoadingOverlay" class="grid-loading-overlay">
					<span class="spinner"></span> Loading permissions...
				</div>
				<div id="myGrid" class="ag-theme-alpine"></div>
			</div>
			<?php
				if((int)$editID > 0){
					$btnName = "Update";
				}else{
					$btnName = "SAVE";
				}
			?>
			<div class="row sticky-actions">
				<div class="col-md-12">
					<input type="hidden" value="<?php echo $editID; ?>" name="editID">
					<input type="submit" id="submitBtn" value="<?php echo $btnName; ?>" class="btn btn-primary">
					<input type="hidden" id="totalPages" name="totalPages" value="<?php echo $i; ?>" />
					<a href="roles.php?view=1" class="btn btn-danger">CANCEL</a>
				</div>
			</div>

				
		</form> 
	</div>	


	
</div>


<?php include "k_files/k_footer.php"; ?>