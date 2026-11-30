import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/services/network/request/support_ticket_model.dart';
import 'package:security_saas/src/localization/generated/l10n.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/option/contact_support/ticket_list/logic/ticket_list_cubit.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

const _assignTypeRole = 4;
const _assignTypeSiteManager = 6;
const _assignTypeSiteSupervisor = 8;

class _RoleUsersMultiSelectDropDown extends StatefulWidget {
  const _RoleUsersMultiSelectDropDown({
    required this.users,
    required this.selectedUserIds,
    required this.hintText,
    required this.noDataText,
    required this.onChanged,
    this.canPick = true,
  });

  final List<SupportRoleUserModel> users;
  final List<String> selectedUserIds;
  final String hintText;
  final String noDataText;
  final ValueChanged<List<String>> onChanged;
  final bool canPick;

  @override
  State<_RoleUsersMultiSelectDropDown> createState() => _RoleUsersMultiSelectDropDownState();
}

class _RoleUsersMultiSelectDropDownState extends State<_RoleUsersMultiSelectDropDown> {
  final TextEditingController _controller = TextEditingController();
  var _isOptionVisible = false;

  @override
  void initState() {
    super.initState();
    _updateDisplayText();
  }

  @override
  void didUpdateWidget(covariant _RoleUsersMultiSelectDropDown oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.selectedUserIds != widget.selectedUserIds || oldWidget.users != widget.users) {
      _updateDisplayText();
    }
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  void _updateDisplayText() {
    final selectedNames = widget.users
        .where((user) => widget.selectedUserIds.contains(user.id))
        .map((user) => user.name ?? '')
        .where((name) => name.isNotEmpty)
        .toList();
    _controller.text = selectedNames.join(', ');
  }

  void _toggleUserSelection(String userId) {
    if (userId.isEmpty) return;
    final updated = List<String>.from(widget.selectedUserIds);
    if (updated.contains(userId)) {
      updated.remove(userId);
    } else {
      updated.add(userId);
    }
    widget.onChanged(updated);
  }

  void _toggleOptions() {
    if (!widget.canPick) return;
    setState(() => _isOptionVisible = !_isOptionVisible);
  }

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      mainAxisSize: MainAxisSize.min,
      children: [
        CommonTextField(
          controller: _controller,
          readOnly: true,
          hintText: widget.hintText,
          onTap: _toggleOptions,
          suffixIcon: Padding(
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
        if (_isOptionVisible && widget.canPick) ...[
          const Gap(Spacing.small),
          Material(
            elevation: 0,
            color: context.colorScheme.surfaceContainerHighest,
            shape: const RoundedRectangleBorder(borderRadius: ShapeBorderRadius.medium),
            child: ConstrainedBox(
              constraints: BoxConstraints(maxHeight: widget.users.length > 3 ? 180 : widget.users.length * 52.0),
              child: widget.users.isEmpty
                  ? Padding(
                      padding: const EdgeInsets.all(Spacing.normal),
                      child: Center(child: Text(widget.noDataText, style: context.textTheme.bodyMedium)),
                    )
                  : Scrollbar(
                      child: ListView.separated(
                        shrinkWrap: true,
                        padding: const EdgeInsets.symmetric(horizontal: Spacing.normal, vertical: Spacing.xSmall),
                        itemCount: widget.users.length,
                        separatorBuilder: (_, _) => Divider(color: context.colorScheme.onSurface.applyOpacity(0.08)),
                        itemBuilder: (context, index) {
                          final user = widget.users[index];
                          final userId = user.id ?? '';
                          final isSelected = widget.selectedUserIds.contains(userId);
                          return CheckboxListTile(
                            contentPadding: EdgeInsets.zero,
                            dense: true,
                            controlAffinity: ListTileControlAffinity.leading,
                            value: isSelected,
                            title: Text(user.name ?? '', style: context.textTheme.bodyMedium),
                            onChanged: userId.isEmpty ? null : (_) => _toggleUserSelection(userId),
                          );
                        },
                      ),
                    ),
            ),
          ),
        ],
      ],
    );
  }
}

Future<void> showApproveTicketDialog({
  required BuildContext context,
  required TicketListModel ticket,
  required TicketListCubit cubit,
}) {
  return showDialog<void>(
    context: context,
    builder: (dialogContext) {
      return _ApproveTicketDialog(ticket: ticket, cubit: cubit);
    },
  );
}

class _ApproveTicketDialog extends StatefulWidget {
  const _ApproveTicketDialog({required this.ticket, required this.cubit});

  final TicketListModel ticket;
  final TicketListCubit cubit;

  @override
  State<_ApproveTicketDialog> createState() => _ApproveTicketDialogState();
}

class _ApproveTicketDialogState extends State<_ApproveTicketDialog> {
  final TextEditingController _notesController = TextEditingController();
  final TextEditingController _siteNameController = TextEditingController();
  final FocusNode _assignRoleFocusNode = FocusNode();

  int? _assignType;
  var _selectedRoleId = '';
  var _selectedRoleName = '';
  var _siteId = '';
  var _selectedSupervisorId = '';
  var _isRolesLoading = false;
  var _isSiteLoading = false;
  var _isRoleUsersLoading = false;
  var _siteLoadFailed = false;
  var _assignmentTypeError = '';
  var _assignToError = '';
  List<SupportRoleModel> _supportRoles = const [];
  List<SupportRoleUserModel> _roleUsers = const [];
  List<AssignToRoleData> _siteOptions = const [];
  List<AssignToRoleData> _supervisorOptions = const [];
  List<String> _selectedUserIds = const [];

  bool get _isEscalated => widget.ticket.reviewStatus == SupportTicketReviewStatus.escalated.value;

  bool get _isGuardTicket => widget.ticket.userType == UserType.guard.value;

  bool get _isSiteManagementTicket => widget.ticket.userType == UserType.siteManagement.value;

  bool get _isSiteSupervisorTicket => widget.ticket.userType == UserType.siteSupervisor.value;

  bool get _showsAssignType => _isGuardTicket || _isSiteManagementTicket || _isSiteSupervisorTicket;

  bool get _isSiteAssignment => _assignType == _assignTypeSiteManager || _assignType == _assignTypeSiteSupervisor;

  bool get _selectedRoleHasSupportPermission {
    if (_selectedRoleId.isEmpty) return true;
    final role = _supportRoles.firstWhereOrNull((item) => item.id == _selectedRoleId);
    return role?.hasSupportPermission ?? false;
  }

  Future<void> _onSupervisorRoleSelected(SupportRoleModel? role) async {
    final roleId = role?.id ?? '';
    setState(() {
      _assignToError = '';
      _selectedRoleName = role?.roleName ?? '';
      _selectedRoleId = roleId;
      _clearSpecificUserSelection();
      _isRoleUsersLoading = false;
    });
    if (roleId.isEmpty || !(role?.hasSupportPermission ?? false)) return;
    await _loadRoleUsers(roleId);
  }

  @override
  void initState() {
    super.initState();
    _assignType = _assignTypeRole;
    WidgetsBinding.instance.addPostFrameCallback((_) => _initializeFromTicket());
  }

  Future<void> _initializeFromTicket() async {
    final ticket = widget.ticket;
    if (ticket.assignmentNotes?.isNotEmpty ?? false) {
      _notesController.text = ticket.assignmentNotes!.trim();
    }
    setState(() => _assignType = _assignTypeRole);
    await _loadRoles();
    if (!mounted) return;
    await _applyExistingRoleSelection(ticket);
  }

  void _clearSpecificUserSelection() {
    _selectedUserIds = const [];
    _roleUsers = const [];
  }

  Future<void> _loadRoleUsers(String roleId) async {
    if (roleId.isEmpty) {
      setState(_clearSpecificUserSelection);
      return;
    }
    setState(() {
      _isRoleUsersLoading = true;
      _clearSpecificUserSelection();
    });
    final users = await widget.cubit.fetchRoleUsersList(roleId);
    if (!mounted) return;
    setState(() {
      _roleUsers = users ?? const [];
      _isRoleUsersLoading = false;
    });
  }

  Future<void> _applyExistingRoleSelection(TicketListModel ticket) async {
    final roleId = ticket.assignToRoleId ?? '';
    var roleName = ticket.assignToRoleData?.roleName ?? ticket.assignToRoleData?.name ?? '';

    if (roleName.isNotEmpty) {
      final role = _supportRoles.firstWhereOrNull((item) => item.roleName == roleName);
      await _onSupervisorRoleSelected(role ?? SupportRoleModel(id: roleId, roleName: roleName));
      return;
    }

    if (roleId.isNotEmpty) {
      final role = _supportRoles.firstWhereOrNull((item) => item.id == roleId);
      await _onSupervisorRoleSelected(role ?? SupportRoleModel(id: roleId));
    }
  }

  @override
  void dispose() {
    _notesController.dispose();
    _siteNameController.dispose();
    _assignRoleFocusNode.dispose();
    super.dispose();
  }

  Future<void> _loadRoles() async {
    setState(() {
      _isRolesLoading = true;
    });
    final roles = await widget.cubit.fetchSupportRolesList();
    if (!mounted) return;
    setState(() {
      _supportRoles = roles ?? const [];
      _isRolesLoading = false;
    });
  }

  Future<void> _loadDefaultSite() async {
    setState(() {
      _isSiteLoading = true;
      _siteLoadFailed = false;
      _siteId = '';
      _selectedSupervisorId = '';
      _siteNameController.clear();
      _siteOptions = const [];
      _supervisorOptions = const [];
    });
    final site = await widget.cubit.fetchGuardDefaultSite(widget.ticket.ticketId ?? '');
    if (!mounted) return;
    final sites = site?.sites ?? const <AssignToRoleData>[];
    final supervisors = site?.supervisors ?? const <AssignToRoleData>[];
    setState(() {
      _isSiteLoading = false;
      _siteLoadFailed = site == null;
      _siteOptions = sites;
      _supervisorOptions = supervisors;
      _siteId = sites.length == 1 ? (sites.first.id ?? '') : '';
      _selectedSupervisorId = supervisors.length == 1 ? (supervisors.first.id ?? '') : '';
      _siteNameController.text = sites.length == 1 ? (sites.first.name ?? '') : (site?.name ?? '');
    });
  }

  Future<void> _onApprove() async {
    final l10n = AppLocalizations.of(context);
    final loadingHandler = LoadingDialogHandler(context: context);
    final assignTo = switch (_assignType) {
      _assignTypeRole => _selectedRoleId,
      _assignTypeSiteSupervisor => _selectedSupervisorId,
      _ => _siteId,
    };
    final request = (
      ticketId: widget.ticket.ticketId ?? '',
      assignType: _assignType!,
      assignTo: assignTo,
      assignmentNotes: _notesController.text.trim(),
      loadingHandler: loadingHandler.handleLoading,
    );
    final assignToUserIds = _assignType == _assignTypeRole && _selectedUserIds.isNotEmpty
        ? List<String>.from(_selectedUserIds)
        : null;
    final result = _isEscalated
        ? await widget.cubit.assignTicket(
            ticketId: request.ticketId,
            assignType: request.assignType,
            assignTo: request.assignTo,
            assignmentNotes: request.assignmentNotes,
            assignToUserIds: assignToUserIds,
            loadingHandler: request.loadingHandler,
          )
        : await widget.cubit.approveTicket(
            ticketId: request.ticketId,
            assignType: request.assignType,
            assignTo: request.assignTo,
            assignmentNotes: request.assignmentNotes,
            assignToUserIds: assignToUserIds,
            loadingHandler: request.loadingHandler,
          );
    if ((result ?? false) && mounted) {
      showSuccessMessage(
        context: context,
        content: _isEscalated ? l10n.assignTicketSuccess : l10n.approveTicketSuccess,
      );
      context.pop();
    }
  }

  void _onApproveTap() {
    final l10n = AppLocalizations.of(context);
    final showSupervisorField = _assignType == _assignTypeRole;
    if (showSupervisorField &&
        _selectedRoleId.isNotEmpty &&
        (!_selectedRoleHasSupportPermission || (!_isRoleUsersLoading && _roleUsers.isEmpty))) {
      return;
    }

    setState(() {
      _assignmentTypeError = '';
      _assignToError = '';
    });

    var hasError = false;
    if (_showsAssignType && _assignType == null) {
      setState(() => _assignmentTypeError = l10n.pleaseSelectAssignmentType);
      hasError = true;
    }

    if (_assignType == _assignTypeRole && _selectedRoleId.isEmpty) {
      setState(() => _assignToError = l10n.pleaseSelectSupervisorRole);
      hasError = true;
    } else if (_assignType == _assignTypeSiteSupervisor && (_selectedSupervisorId.isEmpty || _isSiteLoading)) {
      setState(() => _assignToError = l10n.pleaseSelectSiteSupervisor);
      hasError = true;
    } else if (_assignType == _assignTypeSiteManager &&
        _siteId.isEmpty &&
        (_isEscalated || (_isSiteSupervisorTicket && _siteOptions.length > 1))) {
      setState(() => _assignToError = l10n.pleaseSelectSiteManagement);
      hasError = true;
    }

    if (hasError) return;
    _onApprove();
  }

  Widget _buildAssigneePicker({
    required List<AssignToRoleData> options,
    required String selectedId,
    required String emptyText,
    required String hintText,
    required ValueChanged<AssignToRoleData> onChanged,
  }) {
    if (options.isEmpty) return _fieldErrorText(emptyText);
    if (options.length == 1) {
      return Text(options.first.name ?? '-', style: context.theme.textTheme.bodyMedium);
    }
    final names = options.map((item) => item.name ?? '').where((name) => name.isNotEmpty).toList();
    final selectedName = options.firstWhereOrNull((item) => item.id == selectedId)?.name;
    return CustomDropDown<String>(
      items: names,
      value: (selectedName == null || selectedName.isEmpty) ? null : selectedName,
      hintText: hintText,
      onChanged: (name) {
        final option = options.firstWhereOrNull((item) => item.name == name);
        if (option != null) onChanged(option);
      },
    );
  }

  Widget _fieldErrorText(String message) {
    if (message.isEmpty) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.only(top: Spacing.xSmall),
      child: Text(message, style: TextStyle(color: context.colorScheme.error, fontSize: 12)),
    );
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = context.theme;
    final roleNames = _supportRoles.map((role) => role.roleName ?? '').where((name) => name.isNotEmpty).toList();
    final assignmentTypeItems = <String>[
      l10n.member,
      if (_isGuardTicket) l10n.siteSupervisor,
      if (_isGuardTicket || _isSiteSupervisorTicket) l10n.sitesManagement,
    ];
    final assignmentTypeLabel = switch (_assignType) {
      _assignTypeRole => l10n.member,
      _assignTypeSiteSupervisor => l10n.siteSupervisor,
      _assignTypeSiteManager => l10n.sitesManagement,
      _ => null,
    };
    final showSupervisorField = _assignType == _assignTypeRole;
    final isApproveDisabled =
        showSupervisorField &&
        _selectedRoleId.isNotEmpty &&
        (!_selectedRoleHasSupportPermission || (!_isRoleUsersLoading && _roleUsers.isEmpty));

    return CommonAlertDialog(
      title: _isEscalated ? l10n.assignTicket : l10n.approveTicket,
      hasCloseButton: true,
      onClose: () => context.pop(),
      customContent: Padding(
        padding: const EdgeInsets.all(Spacing.normal),
        child: Column(
          children: [
            Expanded(
              child: SingleChildScrollView(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      l10n.approveTicketAssignmentHelper,
                      style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant),
                    ),
                    const Gap(Spacing.normal),
                    if (_showsAssignType) ...[
                      InputFieldDecoration(
                        labelText: l10n.assignmentType,
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            CustomDropDown<String>(
                              items: assignmentTypeItems,
                              value: assignmentTypeLabel,
                              hintText: l10n.assignmentType,
                              onChanged: (selectedType) {
                                setState(() {
                                  _assignmentTypeError = '';
                                  _assignToError = '';
                                  _selectedRoleId = '';
                                  _selectedRoleName = '';
                                  _selectedSupervisorId = '';
                                  _siteId = '';
                                  _siteNameController.clear();
                                  _clearSpecificUserSelection();
                                });
                                if (selectedType == l10n.siteSupervisor) {
                                  setState(() => _assignType = _assignTypeSiteSupervisor);
                                  _loadDefaultSite();
                                } else if (selectedType == l10n.sitesManagement) {
                                  setState(() => _assignType = _assignTypeSiteManager);
                                  _loadDefaultSite();
                                } else if (selectedType == l10n.member) {
                                  setState(() => _assignType = _assignTypeRole);
                                  if (_supportRoles.isEmpty && !_isRolesLoading) {
                                    _loadRoles();
                                  }
                                }
                              },
                            ),
                            _fieldErrorText(_assignmentTypeError),
                          ],
                        ),
                      ),
                    ],
                    if (showSupervisorField || _isSiteAssignment) ...[
                      const Gap(Spacing.normal),
                      if (showSupervisorField) ...[
                        InputFieldDecoration(
                          labelText: l10n.assignToMember,
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              CustomDropDown<String>(
                                key: ValueKey('${roleNames.length}_$_isRolesLoading'),
                                items: roleNames,
                                focus: _assignRoleFocusNode,
                                value: _selectedRoleName.isEmpty ? null : _selectedRoleName,
                                hintText: l10n.selectRole,
                                canPick: !_isRolesLoading,
                                noDataText: l10n.noDataFound,
                                onChanged: _isRolesLoading
                                    ? (_) {}
                                    : (selectedRole) {
                                        final role = _supportRoles.firstWhereOrNull(
                                          (item) => item.roleName == selectedRole,
                                        );
                                        _onSupervisorRoleSelected(role);
                                      },
                              ),
                              _fieldErrorText(_assignToError),
                              if (_selectedRoleId.isNotEmpty && !_selectedRoleHasSupportPermission)
                                _fieldErrorText(l10n.roleDoesNotHaveSupportTicketPermission),
                            ],
                          ),
                        ),
                        if (_selectedRoleId.isNotEmpty && _selectedRoleHasSupportPermission) ...[
                          const Gap(Spacing.normal),
                          InputFieldDecoration(
                            labelText: l10n.assignToSpecificUsersOptional,
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                _isRoleUsersLoading
                                    ? const Padding(
                                        padding: EdgeInsets.symmetric(vertical: Spacing.small),
                                        child: Center(child: LoadingIndicator()),
                                      )
                                    : _roleUsers.isEmpty
                                    ? _fieldErrorText(l10n.noUsersFoundForSelectedRole)
                                    : Column(
                                        crossAxisAlignment: CrossAxisAlignment.start,
                                        children: [
                                          _RoleUsersMultiSelectDropDown(
                                            users: _roleUsers,
                                            selectedUserIds: _selectedUserIds,
                                            hintText: l10n.selectSpecificUsers,
                                            noDataText: l10n.noUsersFoundForSelectedRole,
                                            canPick: !_isRoleUsersLoading,
                                            onChanged: (selectedIds) => setState(() => _selectedUserIds = selectedIds),
                                          ),
                                          const Gap(Spacing.xSmall),
                                          Text(
                                            l10n.leaveEmptyToAssignAllUsersOfRole,
                                            style: theme.textTheme.bodySmall?.copyWith(
                                              color: theme.colorScheme.onSurfaceVariant,
                                            ),
                                          ),
                                        ],
                                      ),
                              ],
                            ),
                          ),
                        ],
                      ] else if (_isSiteAssignment) ...[
                        InputFieldDecoration(
                          labelText: _assignType == _assignTypeSiteManager ? l10n.sitesManagement : l10n.siteSupervisor,
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              if (_isSiteLoading)
                                const Padding(
                                  padding: EdgeInsets.symmetric(vertical: Spacing.small),
                                  child: Center(child: LoadingIndicator()),
                                )
                              else if (_assignType == _assignTypeSiteSupervisor)
                                _buildAssigneePicker(
                                  options: _supervisorOptions,
                                  selectedId: _selectedSupervisorId,
                                  emptyText: l10n.noSiteSupervisorForEmployeeSite,
                                  hintText: l10n.selectSiteSupervisor,
                                  onChanged: (option) => setState(() {
                                    _assignToError = '';
                                    _selectedSupervisorId = option.id ?? '';
                                  }),
                                )
                              else if (_isSiteSupervisorTicket && _siteOptions.length > 1)
                                _buildAssigneePicker(
                                  options: _siteOptions,
                                  selectedId: _siteId,
                                  emptyText: l10n.noDataFound,
                                  hintText: l10n.selectSiteManagement,
                                  onChanged: (option) => setState(() {
                                    _assignToError = '';
                                    _siteId = option.id ?? '';
                                    _siteNameController.text = option.name ?? '';
                                  }),
                                )
                              else
                                CommonTextField(
                                  controller: _siteNameController,
                                  readOnly: true,
                                  hintText: _siteLoadFailed ? l10n.noDataFound : l10n.sitesManagement,
                                ),
                              _fieldErrorText(_assignToError),
                            ],
                          ),
                        ),
                      ],
                    ],
                    const Gap(Spacing.normal),
                    InputFieldDecoration(
                      labelText: l10n.assignmentNotes,
                      child: CommonTextField(
                        controller: _notesController,
                        hintText: l10n.enterAssignmentNotesOptional,
                        maxLines: 4,
                        maxLength: 500,
                      ),
                    ),
                  ],
                ),
              ),
            ),
            const Gap(Spacing.normal),
            Row(
              children: [
                Expanded(
                  child: ElevatedButton(
                    style: ElevatedButtonSecondaryStyle(context),
                    onPressed: () => context.pop(),
                    child: Text(
                      l10n.cancel,
                      style: theme.textTheme.bodyMedium?.copyWith(color: theme.colorScheme.onSurface),
                    ),
                  ),
                ),
                const Gap(Spacing.normal),
                Expanded(
                  child: ElevatedButton(
                    style: ElevatedButtonPrimaryStyle(context),
                    onPressed: isApproveDisabled ? null : _onApproveTap,
                    child: Text(
                      _isEscalated ? l10n.assignTicket : l10n.approveTicket,
                      style: theme.textTheme.bodyMedium?.copyWith(
                        color: isApproveDisabled ? theme.colorScheme.primary : theme.colorScheme.onPrimary,
                      ),
                    ),
                  ),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

Future<void> showTicketHistoryDialog({
  required BuildContext context,
  required TicketListModel ticket,
  required TicketListCubit cubit,
}) {
  return showDialog<void>(
    context: context,
    builder: (dialogContext) => _TicketHistoryDialog(ticket: ticket, cubit: cubit),
  );
}

class _TicketHistoryDialog extends StatefulWidget {
  const _TicketHistoryDialog({required this.ticket, required this.cubit});

  final TicketListModel ticket;
  final TicketListCubit cubit;

  @override
  State<_TicketHistoryDialog> createState() => _TicketHistoryDialogState();
}

class _TicketHistoryDialogState extends State<_TicketHistoryDialog> {
  var _isLoading = true;
  List<TicketEscalationHistoryItem> _history = const [];

  @override
  void initState() {
    super.initState();
    _loadHistory();
  }

  Future<void> _loadHistory() async {
    setState(() => _isLoading = true);
    final history = await widget.cubit.fetchEscalationHistory(widget.ticket.ticketId ?? '');
    if (!mounted) return;
    setState(() {
      _history = history ?? const [];
      _isLoading = false;
    });
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = context.theme;

    return Dialog(
      insetPadding: const EdgeInsets.symmetric(horizontal: Spacing.large),
      backgroundColor: theme.colorScheme.surface,
      shape: const RoundedRectangleBorder(borderRadius: ShapeBorderRadius.medium),
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 640, maxHeight: 560),
        child: Padding(
          padding: const EdgeInsets.all(Spacing.large),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            mainAxisSize: MainAxisSize.min,
            children: [
              Row(
                children: [
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          l10n.ticketHistory,
                          style: theme.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.bold),
                        ),
                        const Gap(Spacing.xSmall),
                        Text(
                          widget.ticket.subject ?? '',
                          style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant),
                        ),
                      ],
                    ),
                  ),
                  IconButton(
                    onPressed: () => context.pop(),
                    padding: EdgeInsets.zero,
                    constraints: const BoxConstraints(),
                    icon: Container(
                      decoration: BoxDecoration(
                        color: theme.colorScheme.onSurface.withValues(alpha: 0.1),
                        shape: BoxShape.circle,
                      ),
                      padding: const EdgeInsets.all(4),
                      child: Icon(Icons.close, size: 16, color: theme.colorScheme.onSurface),
                    ),
                  ),
                ],
              ),
              const CommonDivider(),
              Flexible(
                child: _isLoading
                    ? const Center(child: LoadingIndicator())
                    : _history.isEmpty
                    ? EmptyDataView(
                        icon: LottieBuilder.asset(LottieFiles.emptyView, height: 160, fit: BoxFit.cover),
                        title: l10n.noHistoryFound,
                      )
                    : SingleChildScrollView(child: _TicketHistoryTimeline(history: _history)),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _TicketHistoryTimeline extends StatelessWidget {
  const _TicketHistoryTimeline({required this.history});

  final List<TicketEscalationHistoryItem> history;

  String _assignName(TicketEscalationHistoryItem item) =>
      '${item.actionAssign?.name ?? '-'} (${item.actionAssign?.type})';

  String _description(TicketEscalationHistoryItem item, AppLocalizations l10n) {
    if (!(item.description?.isNotEmpty ?? false)) {
      final action = SupportTicketHistoryAction.fromAction(item.action);
      return switch (action) {
        SupportTicketHistoryAction.ticketCreated => l10n.ticketCreatedHistoryDesc,
        SupportTicketHistoryAction.approved => l10n.ticketApprovedHistoryDesc(_assignName(item)),
        SupportTicketHistoryAction.escalated => l10n.ticketEscalatedHistoryDesc,
        SupportTicketHistoryAction.reassigned => l10n.ticketReassignedHistoryDesc(_assignName(item)),
        SupportTicketHistoryAction.closed => l10n.ticketResolvedHistoryDesc,
        _ => item.description ?? '-',
      };
    }
    return item.description!;
  }

  String _title(TicketEscalationHistoryItem item) {
    return SupportTicketHistoryAction.fromAction(item.action)?.getLocalizedTitle() ?? (item.action ?? '-');
  }

  Color _actionColor(TicketEscalationHistoryItem item, BuildContext context) {
    return SupportTicketHistoryAction.fromAction(item.action)?.color ?? context.colorScheme.primary;
  }

  bool _shouldShowNotes(TicketEscalationHistoryItem item) {
    return SupportTicketHistoryAction.fromAction(item.action) == SupportTicketHistoryAction.escalated &&
        (item.notes?.isNotEmpty ?? false);
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: List.generate(history.length, (index) {
        final item = history[index];
        final userName = item.actionBy?.name ?? 'System';
        final date = item.createdAt?.convertUtcToZone(timezone, 'dd MMM yyyy, hh:mm a') ?? '-';
        final isLast = index == history.length - 1;
        final actionColor = _actionColor(item, context);

        return IntrinsicHeight(
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Column(
                children: [
                  Container(
                    margin: const EdgeInsets.symmetric(vertical: Spacing.xSmall),
                    height: 15,
                    width: 15,
                    decoration: BoxDecoration(
                      color: actionColor.withValues(alpha: 0.3),
                      shape: BoxShape.circle,
                      border: Border.all(color: actionColor, width: 2),
                    ),
                  ),
                  if (!isLast) Expanded(child: Container(width: 1.5, color: context.colorScheme.onPrimaryContainer)),
                ],
              ),
              const Gap(Spacing.small),
              Expanded(
                child: Padding(
                  padding: const EdgeInsets.only(bottom: Spacing.medium),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(_title(item), style: context.textTheme.titleSmall?.copyWith(fontWeight: FontWeight.w600)),
                      Text(_description(item, l10n), style: context.textTheme.bodyMedium),
                      if (_shouldShowNotes(item)) ...[
                        const Gap(Spacing.xSmall),
                        Container(
                          width: double.infinity,
                          padding: PaddingValue.small,
                          decoration: BoxDecoration(
                            color: context.colorScheme.surfaceContainerHighest,
                            borderRadius: ShapeBorderRadius.small,
                          ),
                          child: Text(
                            '${l10n.historyNote} ${item.notes}',
                            style: context.textTheme.bodySmall?.copyWith(color: context.colorScheme.onSurfaceVariant),
                          ),
                        ),
                      ],
                      const Gap(Spacing.xSmall),
                      Text(
                        '$userName  |  $date',
                        style: context.textTheme.bodySmall?.copyWith(color: context.colorScheme.onSurface),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
        );
      }),
    );
  }
}

class SupportTicketShimmer extends StatelessWidget {
  const SupportTicketShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    return const CommonCard(
      child: Column(
        children: [
          Padding(
            padding: EdgeInsetsDirectional.only(start: Spacing.medium, end: Spacing.medium, top: Spacing.medium),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Flexible(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [TextShimmer(width: 100), Gap(Spacing.xSmall), TextShimmer(width: 200)],
                  ),
                ),
              ],
            ),
          ),
          Gap(Spacing.small),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Padding(
                padding: EdgeInsets.symmetric(vertical: Spacing.normal, horizontal: Spacing.normal),
                child: TextShimmer(width: 40),
              ),
              SizedBox(height: 50),
              Padding(
                padding: EdgeInsets.symmetric(vertical: Spacing.normal, horizontal: Spacing.normal),
                child: TextShimmer(width: 40),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class TicketStatus extends StatelessWidget {
  final String status;
  final SupportTicketType supportTicketType;

  const TicketStatus({super.key, required this.status, required this.supportTicketType});

  @override
  Widget build(BuildContext context) {
    return Material(
      borderRadius: BorderRadius.circular(8),
      color: switch (supportTicketType) {
        SupportTicketType.pending => StatusColor.of(context).pending,
        SupportTicketType.closed => context.colorScheme.error,
        SupportTicketType.responded => StatusColor.of(context).success,
      },
      child: Padding(
        padding: const EdgeInsets.symmetric(vertical: Spacing.xSmall, horizontal: Spacing.xMedium),
        child: Text(
          supportTicketType.getLocalizedValue().capitalize,
          style: context.textTheme.bodyMedium?.copyWith(color: context.colorScheme.onPrimary),
        ),
      ),
    );
  }
}

class NoTicketsView extends StatelessWidget {
  const NoTicketsView({super.key});

  @override
  Widget build(BuildContext context) {
    final theme = context.theme;

    return ListView(
      children: [
        Gap(context.height / 4),
        Container(
          decoration: BoxDecoration(
            shape: BoxShape.circle,
            border: Border.all(color: context.colorScheme.onPrimaryContainer, width: 1),
          ),
          child: Padding(
            padding: PaddingValue.large,
            child: SvgImageFromAsset(
              SvgIcons.icnTicket,
              fit: BoxFit.scaleDown,
              color: context.colorScheme.onPrimaryContainer,
            ),
          ),
        ),
        const Gap(Spacing.large),
        Align(
          alignment: Alignment.center,
          child: Text(
            AppLocalizations.of(context).noTicketsCreatedYet,
            style: theme.textTheme.titleLarge?.copyWith(color: theme.colorScheme.onSurface),
          ),
        ),
        const Gap(Spacing.normal),
        Padding(
          padding: const EdgeInsetsDirectional.symmetric(horizontal: Spacing.xxxLarge),
          child: ElevatedButton(
            style: ElevatedButtonPrimaryStyle(context),
            onPressed: () {
              context.push('${context.currentPath}/create-ticket').then((value) {
                if (value == true && context.mounted) {
                  return context.read<TicketListCubit>().onRefresh();
                }
              });
            },
            child: Text(AppLocalizations.of(context).createNewTicket),
          ),
        ),
      ],
    );
  }
}

Future<Map<String, dynamic>?> showSupportTicketFilterDialog({
  required BuildContext context,
  SupportTicketReviewStatus? selectedReviewStatus,
  SupportTicketType? selectedStatus,
  bool showReviewStatusFilter = true,
  bool showStatusFilter = true,
  VoidCallback? onClearFilter,
}) async {
  final l10n = AppLocalizations.of(context);
  final reviewStatusItems = [
    l10n.all,
    ...SupportTicketReviewStatus.values.map((status) => status.getLocalizedValue().capitalize),
  ];
  final statusItems = [l10n.all, ...SupportTicketType.values.map((status) => status.getLocalizedValue().capitalize)];

  SupportTicketReviewStatus? tempReviewStatus = selectedReviewStatus;
  SupportTicketType? tempStatus = selectedStatus;

  return showModalBottomSheet<Map<String, dynamic>?>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: Colors.transparent,
    builder: (dialogContext) {
      return StatefulBuilder(
        builder: (ctx, setState) {
          return CommonFilterBottomSheet(
            title: l10n.filter,
            subtitle: l10n.supportTicket,
            onClear: onClearFilter != null
                ? () {
                    onClearFilter();
                    ctx.pop();
                  }
                : null,
            onApply: () {
              ctx.pop({
                'reviewStatus': showReviewStatusFilter ? tempReviewStatus : null,
                'status': showStatusFilter ? tempStatus : null,
              });
            },
            child: Column(
              spacing: Spacing.medium,
              mainAxisSize: MainAxisSize.min,
              children: [
                if (showReviewStatusFilter)
                  InputFieldDecoration(
                    labelText: l10n.reviewStatus,
                    child: CustomDropDown<String>(
                      items: reviewStatusItems,
                      value: tempReviewStatus == null ? l10n.all : tempReviewStatus!.getLocalizedValue().capitalize,
                      onChanged: (value) {
                        setState(() {
                          if (value == l10n.all) {
                            tempReviewStatus = null;
                          } else {
                            tempReviewStatus = SupportTicketReviewStatus.values.firstWhere(
                              (status) => status.getLocalizedValue().capitalize == value,
                            );
                          }
                        });
                      },
                      hintText: l10n.reviewStatus,
                    ),
                  ),
                if (showStatusFilter)
                  InputFieldDecoration(
                    labelText: l10n.selectStatus,
                    child: CustomDropDown<String>(
                      items: statusItems,
                      value: tempStatus == null ? l10n.all : tempStatus!.getLocalizedValue().capitalize,
                      onChanged: (value) {
                        setState(() {
                          if (value == l10n.all) {
                            tempStatus = null;
                          } else {
                            tempStatus = SupportTicketType.values.firstWhere(
                              (status) => status.getLocalizedValue().capitalize == value,
                            );
                          }
                        });
                      },
                      hintText: l10n.selectStatus,
                    ),
                  ),
              ],
            ),
          );
        },
      );
    },
  );
}
