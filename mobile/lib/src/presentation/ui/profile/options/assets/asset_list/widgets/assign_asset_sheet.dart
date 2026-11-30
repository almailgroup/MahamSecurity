import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/data/model/asset_model.dart';
import 'package:security_saas/src/data/model/site_list_model.dart';
import 'package:security_saas/src/data/repository/asset_repository.dart';
import 'package:security_saas/src/data/repository/company_repository.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/data/repository/site_supervisor_repository.dart';
import 'package:security_saas/src/data/services/network/response/guard_response_data.dart';
import 'package:security_saas/src/data/services/network/response/site_supervisor_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/assets/asset_list/logic/asset_list_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/assets/asset_list/widgets/asset_helpers.dart';
import 'package:security_saas/src/utils/enum.dart';

enum AssetAssignMode { assign, reassign }

enum _AssignTarget { supervisor, employee }

Future<bool?> showAssignAssetSheet(
  BuildContext context, {
  AssetModel? defaultAsset,
  AssetAssignMode mode = AssetAssignMode.assign,
  Future<bool> Function({
    required List<String> assetIds,
    required AssetAssignmentLevel level,
    String? toSiteId,
    String? toUserId,
    String? notes,
    bool reassign,
  })?
  onAssign,
}) {
  return showModalBottomSheet<bool>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    builder: (sheetContext) =>
        _AssignAssetSheet(parentContext: context, defaultAsset: defaultAsset, mode: mode, onAssign: onAssign),
  );
}

class _AssignAssetSheet extends StatefulWidget {
  const _AssignAssetSheet({
    required this.parentContext,
    this.defaultAsset,
    this.mode = AssetAssignMode.assign,
    this.onAssign,
  });

  final BuildContext parentContext;
  final AssetModel? defaultAsset;
  final AssetAssignMode mode;
  final Future<bool> Function({
    required List<String> assetIds,
    required AssetAssignmentLevel level,
    String? toSiteId,
    String? toUserId,
    String? notes,
    bool reassign,
  })?
  onAssign;

  @override
  State<_AssignAssetSheet> createState() => _AssignAssetSheetState();
}

class _AssignAssetSheetState extends State<_AssignAssetSheet> {
  final _formKey = GlobalKey<FormState>();
  late final TextEditingController _notesController;
  late final TextEditingController _lockedAssetController;
  late _AssignTarget _assignTarget;
  List<SiteData> _sites = [];
  List<AssetModel> _assets = [];
  List<SiteSupervisorListItem> _supervisors = [];
  List<GuardResponseData> _employees = [];
  List<String> _selectedAssetIds = [];
  String? _selectedSiteId;
  String? _selectedUserId;
  bool _loadingSites = false;
  bool _loadingPeople = false;
  bool _loadingAssets = false;
  int _requestId = 0;

  bool get _isReassign => widget.mode == AssetAssignMode.reassign;

  bool get _isSiteActor {
    final userData = widget.parentContext.read<UserProfileBloc>().state.data;
    return userData?.userType == UserType.siteSupervisor.value;
  }

  bool get _assignToEmployee => _isSiteActor || _assignTarget == _AssignTarget.employee;

  bool get _assignToSupervisor => !_isSiteActor && _assignTarget == _AssignTarget.supervisor;

  bool get _hasSite => _selectedSiteId != null && _selectedSiteId!.isNotEmpty;

  String get _lockedAssetLabel {
    final asset = widget.defaultAsset;
    final label = '${asset?.displaySerial ?? ''} ${asset?.displayName ?? ''}'.trim();
    return label.isEmpty ? '-' : label;
  }

  String _supervisorLabel(SiteSupervisorListItem item) {
    final name = item.name?.trim() ?? '';
    final number = item.supervisorNumber?.trim() ?? '';
    if (name.isNotEmpty && number.isNotEmpty) return '$name ($number)';
    if (name.isNotEmpty) return name;
    return '-';
  }

  String _employeeLabel(GuardResponseData item) {
    final name = item.name?.trim() ?? '';
    final site = item.siteDetails?.name?.trim() ?? '';
    if (name.isNotEmpty && site.isNotEmpty) return '$name ($site)';
    if (name.isNotEmpty) return name;
    return '-';
  }

  bool _isCompanyPool(AssetModel asset) {
    final guardId = asset.currentGuardId?.trim() ?? '';
    final supervisorId = asset.currentSupervisorId?.trim() ?? '';
    final siteId = asset.currentSiteId?.trim() ?? '';
    return asset.isAvailable && guardId.isEmpty && supervisorId.isEmpty && siteId.isEmpty;
  }

  bool _assetMatches(AssetModel asset) {
    if (!asset.isActiveStatus) return false;
    if (_isSiteActor) return asset.isWithSite;
    if (!_hasSite) return false;
    if (_assignToSupervisor) return _isCompanyPool(asset);
    return _isCompanyPool(asset) || (asset.isWithSite && asset.currentSiteId == _selectedSiteId);
  }

  void _applyAssetSelection(List<AssetModel> assets) {
    final filtered = assets.where(_assetMatches).toList();
    final preset = widget.defaultAsset;
    if (preset != null &&
        preset.id.isNotEmpty &&
        _assetMatches(preset) &&
        !filtered.any((item) => item.id == preset.id)) {
      filtered.insert(0, preset);
    }
    _assets = filtered;
    _selectedAssetIds = _selectedAssetIds.where((id) => _assets.any((item) => item.id == id)).toList();
  }

  _AssignTarget _initialTarget() {
    if (_isSiteActor) return _AssignTarget.employee;
    if (_isReassign && (widget.defaultAsset?.isWithEmployee ?? false)) return _AssignTarget.employee;
    return _AssignTarget.supervisor;
  }

  String? _initialSiteId() {
    final asset = widget.defaultAsset;
    if (asset == null) return null;
    if (_isReassign) return asset.currentSiteId;
    if (asset.isWithSite) return asset.currentSiteId;
    return null;
  }

  @override
  void initState() {
    super.initState();
    _notesController = TextEditingController();
    _lockedAssetController = TextEditingController(text: _lockedAssetLabel);
    _assignTarget = _initialTarget();
    _selectedSiteId = _initialSiteId();
    final presetId = widget.defaultAsset?.id ?? '';
    _selectedAssetIds = presetId.isEmpty ? [] : [presetId];
    _loadingSites = !_isSiteActor;
    _loadingPeople = true;
    _loadingAssets = !_isReassign;
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) _load();
    });
  }

  Future<void> _load() async {
    try {
      if (!_isSiteActor) {
        final sites = await RepositoryProvider.of<CompanyRepository>(
          widget.parentContext,
        ).getSiteList(page: 0, limit: 0, isActive: ActiveStatus.active.value);
        if (!mounted) return;
        _sites = sites.where((site) => site.id.isNotEmpty).toList();
      }
      await _reload();
    } catch (error) {
      if (!mounted) return;
      setState(() => _loadingSites = false);
      showErrorMessage(context: context, content: assetPickerErrorMessage(error, context.localizations));
    }
  }

  void _onSiteChanged(String? value) {
    setState(() {
      _selectedSiteId = value;
      _selectedUserId = null;
      _assignTarget = _AssignTarget.supervisor;
      _supervisors = [];
      _employees = [];
      if (!_isReassign) {
        _selectedAssetIds = [];
        _assets = [];
      }
    });
    _reload();
  }

  void _onAssignTargetChanged(String? value) {
    final next = value == 'employee' ? _AssignTarget.employee : _AssignTarget.supervisor;
    if (next == _assignTarget) return;
    setState(() {
      _assignTarget = next;
      _selectedUserId = null;
      _supervisors = [];
      _employees = [];
      if (!_isReassign) {
        _selectedAssetIds = [];
        _assets = [];
      }
    });
    _reload();
  }

  Future<void> _reload() async {
    final requestId = ++_requestId;
    final siteId = _selectedSiteId;
    final assignToEmployee = _assignToEmployee;
    final assignToSupervisor = _assignToSupervisor;
    final shouldLoadPeople = assignToEmployee ? (_isSiteActor || _hasSite) : (_hasSite && assignToSupervisor);
    final shouldLoadAssets = !_isReassign && (_isSiteActor || _hasSite);
    setState(() {
      _loadingSites = false;
      _loadingPeople = shouldLoadPeople;
      _loadingAssets = shouldLoadAssets;
    });

    try {
      final assetRepository = RepositoryProvider.of<AssetRepository>(widget.parentContext);
      final siteSupervisorRepository = RepositoryProvider.of<SiteSupervisorRepository>(widget.parentContext);
      final guardRepository = RepositoryProvider.of<GuardRepository>(widget.parentContext);

      List<SiteSupervisorListItem> supervisors = const [];
      if (assignToSupervisor && siteId != null && siteId.isNotEmpty) {
        supervisors = (await siteSupervisorRepository.fetchList(
          page: 1,
          limit: 500,
          isActive: ActiveStatus.active.value,
          siteId: siteId,
        )).where((item) => item.id.isNotEmpty).toList();
        final currentSupervisorId = widget.defaultAsset?.currentSupervisorId;
        if (_isReassign && currentSupervisorId != null && currentSupervisorId.isNotEmpty) {
          supervisors = supervisors.where((item) => item.id != currentSupervisorId).toList();
        }
      }

      List<GuardResponseData> employees = const [];
      if (assignToEmployee && (_isSiteActor || (siteId != null && siteId.isNotEmpty))) {
        final guardSiteId = _isSiteActor ? (_isReassign ? widget.defaultAsset?.currentSiteId : null) : siteId;
        employees = (await guardRepository.getGuardList(
          page: 0,
          isActive: ActiveStatus.active.value,
          siteId: guardSiteId,
        )).where((item) => item.id != null && item.id!.isNotEmpty).toList();
        final currentGuardId = widget.defaultAsset?.currentGuardId;
        if (_isReassign && currentGuardId != null && currentGuardId.isNotEmpty) {
          employees = employees.where((item) => item.id != currentGuardId).toList();
        }
      }

      List<AssetModel> assets = const [];
      if (shouldLoadAssets) {
        final status = _isSiteActor
            ? AssetAssignmentStatus.withSite.value
            : assignToSupervisor
            ? AssetAssignmentStatus.available.value
            : null;
        assets = await assetRepository.getAssetList(
          page: 1,
          limit: 200,
          status: status,
          isActive: ActiveStatus.active.value,
        );
      }

      if (!mounted || requestId != _requestId) return;
      setState(() {
        _supervisors = supervisors;
        _employees = employees;
        if (shouldLoadAssets) _applyAssetSelection(assets);
        _loadingPeople = false;
        _loadingAssets = false;
      });
    } catch (error) {
      if (!mounted || requestId != _requestId) return;
      setState(() {
        _loadingPeople = false;
        _loadingAssets = false;
      });
      showErrorMessage(context: context, content: assetPickerErrorMessage(error, context.localizations));
    }
  }

  Future<void> _submit() async {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    final l10n = context.localizations;
    final assetIds = _isReassign && (widget.defaultAsset?.id.isNotEmpty ?? false)
        ? [widget.defaultAsset!.id]
        : _selectedAssetIds;
    if (assetIds.isEmpty) {
      showErrorMessage(context: context, content: l10n.assetPleaseSelectAssets);
      return;
    }
    if (!_isSiteActor && !_hasSite) {
      showErrorMessage(context: context, content: l10n.pleaseSelectSite);
      return;
    }
    if (_selectedUserId == null || _selectedUserId!.isEmpty) {
      showErrorMessage(
        context: context,
        content: _assignToEmployee ? l10n.assetPleaseSelectEmployee : l10n.assetPleaseSelectSupervisor,
      );
      return;
    }

    final assign = widget.onAssign ?? widget.parentContext.read<AssetListBloc>().assignAssets;
    final success = await assign(
      assetIds: assetIds,
      level: _assignToEmployee ? AssetAssignmentLevel.siteToGuard : AssetAssignmentLevel.companyToSite,
      toSiteId: _assignToEmployee ? null : _selectedSiteId,
      toUserId: _selectedUserId,
      notes: _notesController.text.trim().isEmpty ? null : _notesController.text.trim(),
      reassign: _isReassign,
    );
    if (!mounted) return;
    if (success) {
      showSuccessMessage(
        context: context,
        content: _isReassign ? l10n.assetReassignedSuccessfully : l10n.assetAssignedSuccessfully,
      );
      Navigator.of(context).pop(true);
    }
  }

  @override
  void dispose() {
    _notesController.dispose();
    _lockedAssetController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final bottomInset = MediaQuery.viewInsetsOf(context).bottom;
    final title = _isReassign
        ? l10n.reassignAsset
        : _isSiteActor
        ? l10n.assetAssignToEmployee
        : l10n.assignAsset;
    final siteValue = _sites.any((site) => site.id == _selectedSiteId) ? _selectedSiteId : null;
    final userItems = _assignToEmployee
        ? _employees.map((item) => item.id!).toList()
        : _supervisors.map((item) => item.id).toList();
    final userValue = userItems.contains(_selectedUserId) ? _selectedUserId : null;

    return Padding(
      padding: EdgeInsets.only(bottom: bottomInset),
      child: ConstrainedBox(
        constraints: BoxConstraints(maxHeight: MediaQuery.sizeOf(context).height * 0.92),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Flexible(
              child: SingleChildScrollView(
                padding: const EdgeInsets.fromLTRB(Spacing.large, Spacing.large, Spacing.large, Spacing.xLarge),
                child: Form(
                  key: _formKey,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(title, style: context.textTheme.titleLarge?.copyWith(fontWeight: FontWeight.bold)),
                      const Gap(Spacing.large),
                      if (!_isSiteActor) ...[
                        InputFieldDecoration(
                          labelText: '${l10n.site} *',
                          child: _loadingSites
                              ? const Padding(
                                  padding: EdgeInsets.symmetric(vertical: Spacing.medium),
                                  child: LoadingIndicator(size: 24),
                                )
                              : CustomDropDown<String>(
                                  items: _sites.map((site) => site.id).toList(),
                                  value: siteValue,
                                  hintText: l10n.selectSite,
                                  enableSearch: true,
                                  itemModel: (val) =>
                                      _sites
                                          .where((site) => site.id == val)
                                          .map((site) => site.name ?? '-')
                                          .firstOrNull ??
                                      '',
                                  onChanged: _onSiteChanged,
                                  validator: (value) {
                                    if (value == null || value.isEmpty) return l10n.pleaseSelectSite;
                                    return null;
                                  },
                                ),
                        ),
                        if (_hasSite) ...[
                          const Gap(Spacing.medium),
                          InputFieldDecoration(
                            labelText: l10n.assetAssignmentLevel,
                            child: CustomDropDown<String>(
                              items: const ['supervisor', 'employee'],
                              value: _assignToEmployee ? 'employee' : 'supervisor',
                              hintText: l10n.assetAssignmentLevel,
                              itemModel: (val) =>
                                  val == 'employee' ? l10n.assetAssignToEmployee : l10n.assetAssignToSite,
                              onChanged: _onAssignTargetChanged,
                            ),
                          ),
                        ],
                        const Gap(Spacing.medium),
                      ],
                      if (_assignToSupervisor && _hasSite) ...[
                        InputFieldDecoration(
                          labelText: '${l10n.assetSelectSupervisor} *',
                          child: _loadingPeople
                              ? const Padding(
                                  padding: EdgeInsets.symmetric(vertical: Spacing.medium),
                                  child: LoadingIndicator(size: 24),
                                )
                              : _supervisors.isEmpty
                              ? Padding(
                                  padding: const EdgeInsets.symmetric(vertical: Spacing.small),
                                  child: Text(
                                    l10n.assetNoSiteSupervisors,
                                    style: context.textTheme.bodyMedium?.copyWith(
                                      color: context.colorScheme.onSurface.applyOpacity(0.7),
                                    ),
                                  ),
                                )
                              : CustomDropDown<String>(
                                  items: userItems,
                                  value: userValue,
                                  hintText: l10n.assetSelectSupervisorPlaceholder,
                                  enableSearch: true,
                                  itemModel: (val) =>
                                      _supervisors.where((item) => item.id == val).map(_supervisorLabel).firstOrNull ??
                                      '',
                                  onChanged: (value) => setState(() => _selectedUserId = value),
                                  validator: (value) {
                                    if (value == null || value.isEmpty) return l10n.assetPleaseSelectSupervisor;
                                    return null;
                                  },
                                ),
                        ),
                        const Gap(Spacing.medium),
                      ],
                      if (_assignToEmployee && (_isSiteActor || _hasSite)) ...[
                        InputFieldDecoration(
                          labelText: '${l10n.assetSelectEmployee} *',
                          child: _loadingPeople
                              ? const Padding(
                                  padding: EdgeInsets.symmetric(vertical: Spacing.medium),
                                  child: LoadingIndicator(size: 24),
                                )
                              : _employees.isEmpty
                              ? Padding(
                                  padding: const EdgeInsets.symmetric(vertical: Spacing.small),
                                  child: Text(
                                    l10n.noEmployeeAvailable,
                                    style: context.textTheme.bodyMedium?.copyWith(
                                      color: context.colorScheme.onSurface.applyOpacity(0.7),
                                    ),
                                  ),
                                )
                              : CustomDropDown<String>(
                                  items: userItems,
                                  value: userValue,
                                  hintText: l10n.assetSelectEmployeePlaceholder,
                                  enableSearch: true,
                                  itemModel: (val) =>
                                      _employees.where((item) => item.id == val).map(_employeeLabel).firstOrNull ?? '',
                                  onChanged: (value) => setState(() => _selectedUserId = value),
                                  validator: (value) {
                                    if (value == null || value.isEmpty) return l10n.assetPleaseSelectEmployee;
                                    return null;
                                  },
                                ),
                        ),
                        const Gap(Spacing.medium),
                      ],
                      InputFieldDecoration(
                        labelText: _isReassign ? l10n.assetSelectAssets : '${l10n.assetSelectAssets} *',
                        child: _isReassign
                            ? CommonTextField(controller: _lockedAssetController, readOnly: true)
                            : _AssetMultiSelectDropDown(
                                assets: _assets,
                                selectedIds: _selectedAssetIds,
                                hintText: l10n.assetSelectAssetsPlaceholder,
                                noDataText: l10n.assetNoAssetsToAssign,
                                loading: _loadingAssets,
                                enabled: _isSiteActor || _hasSite,
                                validator: (value) {
                                  if (value == null || value.isEmpty) return l10n.assetPleaseSelectAssets;
                                  return null;
                                },
                                onChanged: (value) => setState(() => _selectedAssetIds = value),
                              ),
                      ),
                      if (!_isReassign && !_loadingAssets && (_isSiteActor || _hasSite) && _assets.isEmpty) ...[
                        const Gap(Spacing.xSmall),
                        Text(
                          l10n.assetNoAssetsToAssign,
                          style: context.textTheme.bodySmall?.copyWith(
                            color: context.colorScheme.onSurface.applyOpacity(0.7),
                          ),
                        ),
                      ],
                      const Gap(Spacing.medium),
                      InputFieldDecoration(
                        labelText: l10n.assetNotes,
                        child: CommonTextField(
                          controller: _notesController,
                          hintText: l10n.assetNotes,
                          keyboardType: TextInputType.multiline,
                          maxLines: 4,
                          textInputAction: TextInputAction.newline,
                          validator: (value) {
                            final trimmed = value?.trim() ?? '';
                            if (trimmed.length > 255) return l10n.assetDescriptionMaxLength;
                            return null;
                          },
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            ),
            BottomButtonView(
              child: Row(
                children: [
                  Expanded(
                    child: ElevatedButton(
                      onPressed: () => Navigator.of(context).pop(),
                      style: ElevatedButtonSecondaryStyle(context),
                      child: Text(l10n.cancel),
                    ),
                  ),
                  const Gap(Spacing.small),
                  Expanded(
                    child: ElevatedButton(
                      onPressed: _submit,
                      style: ElevatedButtonPrimaryStyle(context),
                      child: Text(_isReassign ? l10n.reassignAsset : l10n.assetAssign),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _AssetMultiSelectDropDown extends StatefulWidget {
  const _AssetMultiSelectDropDown({
    required this.assets,
    required this.selectedIds,
    required this.hintText,
    required this.noDataText,
    required this.onChanged,
    this.loading = false,
    this.enabled = true,
    this.validator,
  });

  final List<AssetModel> assets;
  final List<String> selectedIds;
  final String hintText;
  final String noDataText;
  final ValueChanged<List<String>> onChanged;
  final bool loading;
  final bool enabled;
  final FormFieldValidator<List<String>>? validator;

  @override
  State<_AssetMultiSelectDropDown> createState() => _AssetMultiSelectDropDownState();
}

class _AssetMultiSelectDropDownState extends State<_AssetMultiSelectDropDown> {
  final TextEditingController _controller = TextEditingController();
  final TextEditingController _searchController = TextEditingController();
  final ScrollController _scrollController = ScrollController();
  var _isOptionVisible = false;
  List<AssetModel> _filteredAssets = [];

  @override
  void initState() {
    super.initState();
    _filteredAssets = List.of(widget.assets);
    _updateDisplayText();
  }

  @override
  void didUpdateWidget(covariant _AssetMultiSelectDropDown oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.selectedIds != widget.selectedIds || oldWidget.assets != widget.assets) {
      _updateDisplayText();
    }
    if (oldWidget.assets != widget.assets) {
      _onSearchChanged(_searchController.text);
    }
  }

  @override
  void dispose() {
    _controller.dispose();
    _searchController.dispose();
    _scrollController.dispose();
    super.dispose();
  }

  String _assetLabel(AssetModel asset) => '${asset.displaySerial} ${asset.displayName}'.trim();

  void _updateDisplayText() {
    _controller.text = widget.assets
        .where((asset) => widget.selectedIds.contains(asset.id))
        .map(_assetLabel)
        .join(', ');
  }

  void _onSearchChanged(String query) {
    final q = query.trim().toLowerCase();
    setState(() {
      if (q.isEmpty) {
        _filteredAssets = List.of(widget.assets);
      } else {
        _filteredAssets = widget.assets.where((asset) => _assetLabel(asset).toLowerCase().contains(q)).toList();
      }
    });
  }

  void _toggleAssetSelection(String assetId) {
    if (assetId.isEmpty) return;
    final updated = List<String>.from(widget.selectedIds);
    if (updated.contains(assetId)) {
      updated.remove(assetId);
    } else {
      updated.add(assetId);
    }
    widget.onChanged(updated);
  }

  void _toggleOptions() {
    if (widget.loading || !widget.enabled) return;
    setState(() {
      _isOptionVisible = !_isOptionVisible;
      if (!_isOptionVisible) {
        _searchController.clear();
        _filteredAssets = List.of(widget.assets);
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    return FormField<List<String>>(
      validator: (_) => widget.validator?.call(widget.selectedIds),
      builder: (field) {
        return Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          mainAxisSize: MainAxisSize.min,
          children: [
            CommonTextField(
              controller: _controller,
              readOnly: true,
              hintText: widget.hintText,
              errorText: field.errorText,
              onTap: _toggleOptions,
              suffixIcon: widget.loading
                  ? const Padding(
                      padding: EdgeInsets.all(14),
                      child: SizedBox(height: 16, width: 16, child: CircularProgressIndicator(strokeWidth: 2)),
                    )
                  : Padding(
                      padding: const EdgeInsets.only(right: 2),
                      child: ActionIcon(
                        onPressed: _toggleOptions,
                        icon: AnimatedContainer(
                          duration: const Duration(milliseconds: 100),
                          transform: Matrix4.rotationZ(_isOptionVisible ? 3.141592653589793 : 0),
                          transformAlignment: Alignment.center,
                          child: SvgImageFromAsset(SvgIcons.icnArrowDown, color: context.colorScheme.onSurface),
                        ),
                      ),
                    ),
            ),
            if (_isOptionVisible) ...[
              const Gap(Spacing.small),
              Material(
                elevation: 2,
                color: context.colorScheme.surfaceContainerHighest,
                clipBehavior: Clip.antiAlias,
                shape: const RoundedRectangleBorder(borderRadius: ShapeBorderRadius.medium),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Padding(
                      padding: const EdgeInsets.fromLTRB(Spacing.normal, Spacing.small, Spacing.normal, Spacing.xSmall),
                      child: SearchTextField(controller: _searchController, onChanged: _onSearchChanged),
                    ),
                    Divider(height: 1, color: context.colorScheme.onSurface.applyOpacity(0.08)),
                    ConstrainedBox(
                      constraints: const BoxConstraints(maxHeight: 240),
                      child: _filteredAssets.isEmpty
                          ? Padding(
                              padding: const EdgeInsets.symmetric(vertical: Spacing.normal),
                              child: Center(child: Text(widget.noDataText, style: context.textTheme.bodyMedium)),
                            )
                          : Scrollbar(
                              controller: _scrollController,
                              thumbVisibility: _filteredAssets.length > 4,
                              child: ListView.separated(
                                controller: _scrollController,
                                shrinkWrap: true,
                                padding: const EdgeInsets.symmetric(
                                  horizontal: Spacing.small,
                                  vertical: Spacing.xSmall,
                                ),
                                itemCount: _filteredAssets.length,
                                separatorBuilder: (_, _) =>
                                    Divider(height: 1, color: context.colorScheme.onSurface.applyOpacity(0.08)),
                                itemBuilder: (context, index) {
                                  final asset = _filteredAssets[index];
                                  final isSelected = widget.selectedIds.contains(asset.id);
                                  return CheckboxListTile(
                                    contentPadding: const EdgeInsets.symmetric(horizontal: Spacing.small),
                                    dense: true,
                                    controlAffinity: ListTileControlAffinity.leading,
                                    value: isSelected,
                                    title: Text(_assetLabel(asset), style: context.textTheme.bodyMedium),
                                    onChanged: (_) => _toggleAssetSelection(asset.id),
                                  );
                                },
                              ),
                            ),
                    ),
                  ],
                ),
              ),
            ],
          ],
        );
      },
    );
  }
}
