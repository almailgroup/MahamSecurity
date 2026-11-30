import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/repository/task_repository.dart';
import 'package:security_saas/src/data/services/network/request/support_ticket_model.dart';
import 'package:security_saas/src/data/services/network/response/complaint_response_data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/complaint/complaint_flow.dart';
import 'package:security_saas/src/presentation/ui/profile/options/leave/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/widgets/profile_widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

import '../../../../../logic/user_profile.dart';

const _assignTypeRole = 4;
const _assignTypeSiteManager = 6;
const _assignTypeSiteSupervisor = 8;

class ComplaintArgs {
  final String? id;
  final String? complaintStatus;
  final List<UploadFileResponse>? taskDocument;
  final List<dynamic>? removeSelectImageList;
  final String? reply;

  const ComplaintArgs({this.id, this.complaintStatus, this.taskDocument, this.removeSelectImageList, this.reply});

  Map<String, dynamic> toMap() {
    return {
      'id': id,
      'complaintStatus': complaintStatus,
      'taskDocument': taskDocument,
      'removeSelectImageList': removeSelectImageList,
      'reply': reply,
    };
  }

  factory ComplaintArgs.fromMap(Map<String, dynamic> map) {
    return ComplaintArgs(
      id: map['id'] as String,
      complaintStatus: map['complaintStatus'] as String,
      taskDocument: map['taskDocument'] as List<UploadFileResponse>,
      removeSelectImageList: map['removeSelectImageList'] as List<dynamic>,
      reply: map['reply'] as String,
    );
  }
}

class ComplaintListItemView extends StatelessWidget {
  const ComplaintListItemView({
    super.key,
    required this.data,
    this.onUpdateTap,
    this.isDetailView = false,
    this.onInfoIconTap,
    this.onTapDelete,
    this.showDeleteButton = true,
    this.showEditButton = true,
    this.showInfoButton = true,
    this.isGuard = false,
    this.onApprovePressed,
    this.onReplyPressed,
  });

  final ComplaintResponseData data;
  final VoidCallback? onUpdateTap;
  final VoidCallback? onInfoIconTap;
  final bool isDetailView;
  final bool showDeleteButton;
  final bool showEditButton;
  final bool showInfoButton;
  final VoidCallback? onTapDelete;
  final bool isGuard;
  final VoidCallback? onApprovePressed;
  final VoidCallback? onReplyPressed;

  bool _showsAssignedTo(UserType? userType) => userType == UserType.company || userType == UserType.companyRole;

  String _assignToRoleLabel() => complainAssignedToLabel(data);

  @override
  Widget build(BuildContext context) {
    final scheme = context.colorScheme;
    final textTheme = Theme.of(context).textTheme;
    final hasDocs = data.documents?.isNotEmpty ?? false;
    final hasReplyDocs = data.replyDocuments?.isNotEmpty ?? false;
    final l10n = context.localizations;
    final timezone = RepositoryProvider.of<CommonRepository>(context).getCompanyTimeZone();
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);

    return InkWell(
      onTap: onInfoIconTap,
      child: CommonCard(
        child: ListView(
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          children: [
            Padding(
              padding: PaddingValue.medium,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Expanded(
                        child: Text(
                          data.subject ?? '',
                          style: textTheme.titleMedium?.copyWith(color: scheme.onSurface, fontWeight: FontWeight.w600),
                        ),
                      ),
                      Wrap(
                        spacing: Spacing.small,
                        runSpacing: Spacing.xSmall,
                        alignment: WrapAlignment.end,
                        children: [
                          Builder(
                            builder: (context) {
                              final status = data.status ?? ComplaintStatus.pending;
                              return _ComplaintInfoChip(
                                label: status.getLocalizedValue(),
                                color: status.color,
                              );
                            },
                          ),
                          Builder(
                            builder: (context) {
                              final priority = ComplaintPriority.fromValue(data.priority);
                              return _ComplaintInfoChip(
                                label: priority.getLocalizedValue(),
                                color: priority.color,
                              );
                            },
                          ),
                          /*if (!isDetailView && showInfoButton)
                            GestureDetector(
                              onTap: onInfoIconTap,
                              child: SvgImageFromAsset(SvgIcons.icnInfo, color: context.colorScheme.onPrimaryContainer),
                            ),*/
                        ],
                      ),
                    ],
                  ),
                  const Gap(Spacing.small),
                  // User Info
                  if (!isGuard)
                    Row(
                      children: [
                        Flexible(
                          child: ClipOval(
                            child: (data.user?.profileImage ?? '').isNotEmpty
                                ? NetworkImageBuilder(
                                    imageUrl:
                                        '${AppEnvironment.fromDartEnvironment().imageBaseUrl}${data.user?.profileImage}',
                                    height: 48,
                                    width: 48,
                                    fit: BoxFit.cover,
                                    placeholderBuilder: (context) => const UserAvatar(),
                                  )
                                : CircleAvatar(
                                    radius: 24,
                                    child: Text(
                                      (data.user?.name ?? '').toDefaultProfile(),
                                      style: TextStyle(color: context.colorScheme.onPrimary),
                                    ),
                                  ),
                          ),
                        ),
                        const Gap(Spacing.small),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                data.user?.name ?? '-',
                                style: textTheme.bodyMedium?.copyWith(color: scheme.onSurface),
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                              ),
                              Text(
                                data.user?.email ?? '-',
                                style: textTheme.bodySmall?.copyWith(color: scheme.onSurface),
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                              ),
                              Text(
                                data.user?.mobile ?? '-',
                                style: textTheme.bodySmall?.copyWith(color: scheme.onSurface),
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  if (isGuard && !isDetailView) Text(data.description ?? '-', style: textTheme.bodyMedium),
                  if (isDetailView) ...[
                    // Description
                    const Gap(Spacing.xSmall),
                    Text(context.localizations.description, style: textTheme.titleSmall),
                    const Gap(Spacing.small),
                    Container(
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: scheme.surface, // light green background
                        borderRadius: BorderRadius.circular(8),
                      ),
                      child: Text(
                        data.description ?? '-',
                        style: textTheme.bodyMedium?.copyWith(color: context.colorScheme.onSurface),
                      ),
                    ),

                    // Attachments
                    if (hasDocs) ...[
                      const Gap(Spacing.small),
                      Text(
                        context.localizations.attachments(hasDocs ? data.documents!.length : 0),
                        style: textTheme.titleSmall,
                      ),
                      const Gap(Spacing.small),
                      BuildFileGrid(
                        showUploadFileButton: false,
                        showRemoveImageButton: false,
                        onDocumentTap: (filePath) =>
                            context.push(complaintActionPath(context.currentPath, 'document-view'), extra: filePath),
                        onRemoveFile: (index) {},
                        selectImageList: data.documents?.map((e) => e.fileUrl).toList() as List<dynamic>,
                        onAddMoreDocuments: () {},
                      ),
                    ],

                    // Reply
                    if (data.reply?.isNotEmpty ?? false) ...[
                      const Gap(Spacing.small),
                      Text(context.localizations.companyReply, style: textTheme.titleSmall),
                      const Gap(Spacing.small),
                      Container(
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: scheme.surface, // light green background
                          borderRadius: BorderRadius.circular(8),
                        ),
                        child: Text(
                          data.reply!,
                          style: textTheme.bodyMedium?.copyWith(color: context.colorScheme.onSurface),
                        ),
                      ),
                    ],

                    // Reply Documents
                    if (hasReplyDocs) ...[
                      const Gap(Spacing.small),
                      Text(
                        context.localizations.replyAttachments(hasReplyDocs ? data.replyDocuments!.length : 0),
                        style: textTheme.titleSmall,
                      ),
                      const Gap(Spacing.small),
                      BuildFileGrid(
                        showUploadFileButton: false,
                        showRemoveImageButton: false,
                        onDocumentTap: (filePath) =>
                            context.push(complaintActionPath(context.currentPath, 'document-view'), extra: filePath),
                        onRemoveFile: (index) {},
                        selectImageList: data.replyDocuments?.map((e) => e.fileUrl).toList() as List<dynamic>,
                        onAddMoreDocuments: () {},
                      ),
                    ],
                    // Action buttons
                    // const Gap(Spacing.small),
                  ],
                  if (_showsAssignedTo(userType)) ...[
                    const Gap(Spacing.small),
                    LinkText(
                      textAlign: TextAlign.start,
                      spans: [
                        TextSpan(
                          text: '${l10n.assignTo} : ',
                          style: TextStyle(color: context.colorScheme.onPrimaryContainer, fontSize: 12),
                        ),
                        TextSpan(
                          text: _assignToRoleLabel(),
                          style: TextStyle(fontSize: 14, color: scheme.onSurface, fontWeight: FontWeight.w500),
                        ),
                      ],
                    ),
                  ],
                  const Gap(Spacing.small),
                  Builder(
                    builder: (context) {
                      final priority = ComplaintPriority.fromValue(data.priority);
                      return LinkText(
                        textAlign: TextAlign.start,
                        spans: [
                          TextSpan(
                            text: '${l10n.priority} : ',
                            style: TextStyle(color: context.colorScheme.onPrimaryContainer, fontSize: 12),
                          ),
                          TextSpan(
                            text: priority.getLocalizedValue(),
                            style: TextStyle(color: priority.color, fontWeight: FontWeight.w700, fontSize: 14),
                          ),
                        ],
                      );
                    },
                  ),
                  const Gap(Spacing.small),
                  Builder(
                    builder: (context) {
                      final reviewStatus = data.reviewStatus ?? ComplainReviewStatus.pendingReview;
                      return LinkText(
                        textAlign: TextAlign.start,
                        spans: [
                          TextSpan(
                            text: '${l10n.reviewStatus} : ',
                            style: TextStyle(color: context.colorScheme.onPrimaryContainer, fontSize: 12),
                          ),
                          TextSpan(
                            text: reviewStatus.getLocalizedValue().capitalize,
                            style: TextStyle(color: reviewStatus.color, fontWeight: FontWeight.w700, fontSize: 14),
                          ),
                        ],
                      );
                    },
                  ),
                  const Gap(Spacing.small),
                  Text(
                    data.createdAt?.convertUtcToZone(timezone, 'd MMM, yyyy') ?? '',
                    style: context.textTheme.labelSmall?.copyWith(color: context.colorScheme.onSurface),
                  ),
                ],
              ),
            ),
            Padding(
              padding: const EdgeInsets.only(bottom: Spacing.small, left: Spacing.small, right: Spacing.small),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.end,
                children: [
                  if (({UserType.company}.contains(userType) &&
                          data.canApprove &&
                          (data.reviewStatus == ComplainReviewStatus.pendingReview ||
                              data.reviewStatus == ComplainReviewStatus.escalated)) ||
                      ({UserType.companyRole}.contains(userType) && data.canApprove)) ...[
                    InkWell(
                      onTap: onApprovePressed,
                      child: Container(
                        margin: PaddingValue.xSmall,
                        padding: PaddingValue.xSmall,
                        decoration: BoxDecoration(
                          color: StatusColor.of(context).success.withValues(alpha: 0.2),
                          borderRadius: ShapeBorderRadius.xSmall,
                        ),
                        child: Icon(Icons.check_circle_outline_rounded, color: StatusColor.of(context).success),
                      ),
                    ),
                  ],
                  if (canShowComplainReply(
                    complaint: data,
                    viewer: userType,
                    permissions: rolePermissionList,
                  )) ...[
                    InkWell(
                      onTap: onReplyPressed,
                      child: Container(
                        margin: PaddingValue.xSmall,
                        padding: PaddingValue.xSmall,
                        decoration: BoxDecoration(
                          color: context.colorScheme.primary.withValues(alpha: 0.1),
                          borderRadius: ShapeBorderRadius.xSmall,
                        ),
                        child: Icon(Icons.reply_all_rounded, color: context.colorScheme.primary),
                      ),
                    ),
                  ],
                ],
              ),
            ),
            if (isDetailView && showEditButton) ...[
              const CommonDivider(paddingSize: Spacing.none),
              CommonTileButton(
                onTap: onUpdateTap ?? () {},
                text: context.localizations.update,
                color: scheme.onPrimaryContainer,
              ),
            ] else if (showDeleteButton || showEditButton) ...[
              const CommonDivider(paddingSize: Spacing.none),
              Row(
                children: [
                  if (showEditButton)
                    Expanded(
                      child: TextButton(
                        style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
                        onPressed: onUpdateTap,
                        child: Text(
                          l10n.update,
                          style: context.textTheme.bodyMedium?.copyWith(color: scheme.onPrimaryContainer),
                        ),
                      ),
                    ),
                  if (showDeleteButton && showEditButton) const CommonVerticalDivider(),
                  if (showDeleteButton)
                    Expanded(
                      child: TextButton(
                        style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
                        onPressed: onTapDelete,
                        child: Text(l10n.delete, style: context.textTheme.bodyMedium?.copyWith(color: scheme.error)),
                      ),
                    ),
                ],
              ),
            ],
          ],
        ),
      ),
    );
  }
}

class _ComplaintInfoChip extends StatelessWidget {
  const _ComplaintInfoChip({required this.label, required this.color});

  final String label;
  final Color color;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: Spacing.small, vertical: 2),
      decoration: BoxDecoration(
        color: color.applyOpacity(0.1),
        borderRadius: BorderRadius.circular(Spacing.xSmall),
        border: Border.all(color: color),
      ),
      child: Text(
        label,
        style: context.textTheme.bodySmall?.copyWith(color: color, fontWeight: FontWeight.w500),
      ),
    );
  }
}

class _ComplaintRoleUsersMultiSelectDropDown extends StatefulWidget {
  const _ComplaintRoleUsersMultiSelectDropDown({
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
  State<_ComplaintRoleUsersMultiSelectDropDown> createState() => _ComplaintRoleUsersMultiSelectDropDownState();
}

class _ComplaintRoleUsersMultiSelectDropDownState extends State<_ComplaintRoleUsersMultiSelectDropDown> {
  final TextEditingController _controller = TextEditingController();
  var _isOptionVisible = false;

  @override
  void initState() {
    super.initState();
    _updateDisplayText();
  }

  @override
  void didUpdateWidget(covariant _ComplaintRoleUsersMultiSelectDropDown oldWidget) {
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

Future<bool?> showApproveComplaintDialog({
  required BuildContext context,
  required ComplaintResponseData complaint,
  required bool isReassignFlow,
}) {
  return showDialog<bool>(
    context: context,
    builder: (dialogContext) {
      return _ApproveComplaintDialog(complaint: complaint, isReassignFlow: isReassignFlow);
    },
  );
}

class _ApproveComplaintDialog extends StatefulWidget {
  const _ApproveComplaintDialog({required this.complaint, required this.isReassignFlow});

  final ComplaintResponseData complaint;
  final bool isReassignFlow;

  @override
  State<_ApproveComplaintDialog> createState() => _ApproveComplaintDialogState();
}

class _ApproveComplaintDialogState extends State<_ApproveComplaintDialog> {
  final TextEditingController _notesController = TextEditingController();
  final FocusNode _assignRoleFocusNode = FocusNode();

  int? _assignType;
  var _selectedRoleId = '';
  var _selectedRoleName = '';
  var _siteId = '';
  var _selectedSupervisorId = '';
  List<AssignToRoleData> _siteOptions = const [];
  List<AssignToRoleData> _supervisorOptions = const [];
  var _isRolesLoading = false;
  var _isSiteLoading = false;
  var _isRoleUsersLoading = false;
  var _assignmentTypeError = '';
  var _assignToError = '';
  var _originalRoleLacksPermission = false;
  var _invalidOriginalRoleName = '';
  List<SupportRoleModel> _complaintRoles = const [];
  List<SupportRoleUserModel> _roleUsers = const [];
  List<String> _selectedUserIds = const [];

  TaskRepository get _taskRepository => RepositoryProvider.of<TaskRepository>(context);

  bool get _isGuardComplaint => widget.complaint.complainType == ComplainType.guard.type;

  bool get _isSiteSupervisorComplaint => widget.complaint.complainType == ComplainType.siteSupervisor.type;

  bool get _isSiteAssignment => _assignType == _assignTypeSiteManager || _assignType == _assignTypeSiteSupervisor;

  bool get _selectedRoleHasComplainPermission {
    if (_selectedRoleId.isEmpty) return true;
    final role = _complaintRoles.firstWhereOrNull((item) => item.id == _selectedRoleId);
    return role?.hasComplainPermission ?? false;
  }

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _initializeFromComplaint());
  }

  Future<void> _initializeFromComplaint() async {
    final complaint = widget.complaint;
    if (complaint.assignmentNotes?.isNotEmpty ?? false) {
      _notesController.text = complaint.assignmentNotes!.trim();
    }

    setState(() => _assignType = _assignTypeRole);
    await _loadRoles();
    if (!mounted) return;
    await _applyExistingRoleSelection(complaint);
  }

  Future<void> _applyExistingRoleSelection(ComplaintResponseData complaint) async {
    final roleId = complaint.assignToRoleId ?? '';
    var roleName = complaint.assignToRoleData?.roleName ?? '';

    if (roleName.isNotEmpty) {
      final role = _complaintRoles.firstWhereOrNull((item) => item.roleName == roleName);
      if (role != null && !role.hasComplainPermission) {
        setState(() {
          _originalRoleLacksPermission = true;
          _invalidOriginalRoleName = roleName;
        });
        return;
      }
      if (role == null) {
        setState(() {
          _originalRoleLacksPermission = true;
          _invalidOriginalRoleName = roleName;
        });
        return;
      }
      await _onSupervisorRoleSelected(role);
      return;
    }

    if (roleId.isNotEmpty) {
      final role = _complaintRoles.firstWhereOrNull((item) => item.id == roleId);
      if (role != null && !role.hasComplainPermission) {
        setState(() {
          _originalRoleLacksPermission = true;
          _invalidOriginalRoleName = role.roleName ?? '';
        });
        return;
      }
      if (role == null) {
        setState(() {
          _originalRoleLacksPermission = true;
          _invalidOriginalRoleName = '';
        });
        return;
      }
      await _onSupervisorRoleSelected(role);
    }
  }

  Future<void> _loadRoles() async {
    setState(() => _isRolesLoading = true);
    try {
      final roles = await _taskRepository.getComplaintRolesList();
      if (!mounted) return;
      setState(() {
        _complaintRoles = roles;
        _isRolesLoading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() => _isRolesLoading = false);
    }
  }

  Future<void> _loadDefaultSite() async {
    setState(() {
      _isSiteLoading = true;
      _siteId = '';
      _selectedSupervisorId = '';
      _siteOptions = const [];
      _supervisorOptions = const [];
    });
    try {
      final site = await _taskRepository.getGuardDefaultSiteForComplain(complainId: widget.complaint.id ?? '');
      if (!mounted) return;
      final sites = site?.sites ?? const <AssignToRoleData>[];
      final supervisors = site?.supervisors ?? const <AssignToRoleData>[];
      setState(() {
        _isSiteLoading = false;
        _siteOptions = sites;
        _supervisorOptions = supervisors;
        _siteId = sites.length == 1 ? (sites.first.id ?? '') : '';
        _selectedSupervisorId = supervisors.length == 1 ? (supervisors.first.id ?? '') : '';
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _isSiteLoading = false;
      });
    }
  }

  void _clearSpecificUserSelection() {
    _selectedUserIds = const [];
    _roleUsers = const [];
  }

  Future<void> _onSupervisorRoleSelected(SupportRoleModel? role) async {
    final roleId = role?.id ?? '';
    setState(() {
      _assignToError = '';
      _originalRoleLacksPermission = false;
      _selectedRoleName = role?.roleName ?? '';
      _selectedRoleId = roleId;
      _clearSpecificUserSelection();
      _isRoleUsersLoading = false;
    });
    if (roleId.isEmpty || !(role?.hasComplainPermission ?? false)) return;
    await _loadRoleUsers(roleId);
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
    try {
      final users = await _taskRepository.getComplaintRoleUsersList(roleId: roleId);
      if (!mounted) return;
      setState(() {
        _roleUsers = users;
        _isRoleUsersLoading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() => _isRoleUsersLoading = false);
    }
  }

  @override
  void dispose() {
    _notesController.dispose();
    _assignRoleFocusNode.dispose();
    super.dispose();
  }

  Widget _buildAssigneePicker({
    required List<AssignToRoleData> options,
    required String selectedId,
    required String emptyText,
    required String hintText,
    required ValueChanged<AssignToRoleData> onChanged,
  }) {
    if (options.isEmpty) return Text(emptyText, style: context.textTheme.bodySmall);
    if (options.length == 1) {
      return Text(options.first.name ?? '-', style: context.textTheme.bodyMedium);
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

  int get _resolvedAssignType => _assignType ?? _assignTypeRole;

  String get _resolvedAssignTo => switch (_resolvedAssignType) {
    _assignTypeRole => _selectedRoleId,
    _assignTypeSiteSupervisor => _selectedSupervisorId,
    _ => _siteId,
  };

  Future<void> _onSubmit() async {
    final l10n = context.localizations;
    final loadingHandler = LoadingDialogHandler(context: context);
    final assignToUserIds = _resolvedAssignType == _assignTypeRole && _selectedUserIds.isNotEmpty
        ? List<String>.from(_selectedUserIds)
        : null;

    try {
      loadingHandler.handleLoading(true);
      if (widget.isReassignFlow) {
        await _taskRepository.reassignComplain(
          complainId: widget.complaint.id ?? '',
          assignType: _resolvedAssignType,
          assignTo: _resolvedAssignTo,
          assignmentNotes: _notesController.text.trim(),
          assignToUserIds: assignToUserIds,
        );
      } else {
        await _taskRepository.approveComplain(
          complainId: widget.complaint.id ?? '',
          assignType: _resolvedAssignType,
          assignTo: _resolvedAssignTo,
          assignmentNotes: _notesController.text.trim(),
          assignToUserIds: assignToUserIds,
        );
      }
      loadingHandler.handleLoading(false);

      if (!mounted) return;
      showSuccessMessage(
        context: context,
        content: widget.isReassignFlow ? l10n.assignComplaintSuccess : l10n.approveComplaintSuccess,
      );
      context.pop(true);
    } catch (error) {
      loadingHandler.handleLoading(false);
      if (mounted) {
        showErrorMessage(context: context, content: error.toString());
      }
    }
  }

  void _onSubmitTap() {
    final l10n = context.localizations;
    setState(() {
      _assignmentTypeError = '';
      _assignToError = '';
    });

    final showSupervisorField = _assignType == _assignTypeRole;
    if (showSupervisorField &&
        _selectedRoleId.isNotEmpty &&
        (!_selectedRoleHasComplainPermission || (!_isRoleUsersLoading && _roleUsers.isEmpty))) {
      return;
    }

    var hasError = false;
    if (_assignType == null) {
      setState(() => _assignmentTypeError = l10n.pleaseSelectAssignmentType);
      hasError = true;
    }

    if (_resolvedAssignType == _assignTypeRole && _selectedRoleId.isEmpty) {
      setState(() => _assignToError = l10n.pleaseSelectSupervisorRole);
      hasError = true;
    } else if (_resolvedAssignType == _assignTypeSiteSupervisor && (_selectedSupervisorId.isEmpty || _isSiteLoading)) {
      setState(() => _assignToError = l10n.pleaseSelectSiteSupervisor);
      hasError = true;
    } else if (_resolvedAssignType == _assignTypeSiteManager &&
        _siteId.isEmpty &&
        (_isSiteSupervisorComplaint && (_siteOptions.length > 1 || _siteOptions.isEmpty))) {
      setState(() => _assignToError = l10n.pleaseSelectSiteManagement);
      hasError = true;
    }

    if (hasError) return;
    _onSubmit();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final theme = context.theme;
    final roleNames = _complaintRoles.map((role) => role.roleName ?? '').where((name) => name.isNotEmpty).toList();
    final assignmentTypeLabel = switch (_assignType) {
      _assignTypeRole => l10n.member,
      _assignTypeSiteSupervisor => l10n.siteSupervisor,
      _assignTypeSiteManager => l10n.sitesManagement,
      _ => null,
    };
    final assignmentTypeItems = [
      l10n.member,
      if (_isGuardComplaint) l10n.siteSupervisor,
      if (_isGuardComplaint || _isSiteSupervisorComplaint) l10n.sitesManagement,
    ];
    final showSupervisorField = _assignType == _assignTypeRole;
    final showSiteField = _isSiteAssignment;
    final isSubmitDisabled =
        showSupervisorField &&
        _selectedRoleId.isNotEmpty &&
        (!_selectedRoleHasComplainPermission || (!_isRoleUsersLoading && _roleUsers.isEmpty));

    return CommonAlertDialog(
      title: widget.isReassignFlow ? l10n.assignComplaint : l10n.approveComplaint,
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
                      _isGuardComplaint ? l10n.approveTicketAssignmentHelper : l10n.complaintApproveAssignmentHelper,
                      style: theme.textTheme.bodySmall?.copyWith(color: theme.colorScheme.onSurfaceVariant),
                    ),
                    if (assignmentTypeItems.length > 1) ...[
                      const Gap(Spacing.normal),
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
                                  _originalRoleLacksPermission = false;
                                  _selectedRoleId = '';
                                  _selectedRoleName = '';
                                  _siteId = '';
                                  _selectedSupervisorId = '';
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
                                  if (_complaintRoles.isEmpty && !_isRolesLoading) {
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
                    if (showSupervisorField || showSiteField) ...[
                      const Gap(Spacing.normal),
                      if (showSupervisorField) ...[
                        InputFieldDecoration(
                          labelText: l10n.assignToMember,
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              if (_originalRoleLacksPermission)
                                Container(
                                  padding: const EdgeInsets.all(Spacing.small),
                                  margin: const EdgeInsets.only(bottom: Spacing.small),
                                  decoration: BoxDecoration(
                                    color: AppColors.backgroundColor,
                                    borderRadius: BorderRadius.circular(Spacing.small),
                                    border: Border.all(color: AppColors.borderColor),
                                  ),
                                  child: Text(
                                    l10n.originallyRequestedRoleDoesNotHavePermission(_invalidOriginalRoleName),
                                    style: theme.textTheme.bodySmall?.copyWith(
                                      color: AppColors.contentColor,
                                    ),
                                  ),
                                ),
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
                                        final role = _complaintRoles.firstWhereOrNull(
                                          (item) => item.roleName == selectedRole,
                                        );
                                        _onSupervisorRoleSelected(role);
                                      },
                              ),
                              _fieldErrorText(_assignToError),
                              if (_selectedRoleId.isNotEmpty && !_selectedRoleHasComplainPermission)
                                _fieldErrorText(l10n.roleDoesNotHaveComplainPermission),
                            ],
                          ),
                        ),
                        if (_selectedRoleId.isNotEmpty && _selectedRoleHasComplainPermission) ...[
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
                                    ? Container(
                                        padding: const EdgeInsets.all(Spacing.small),
                                        margin: const EdgeInsets.only(bottom: Spacing.small),
                                        width: double.infinity,
                                        decoration: BoxDecoration(
                                          color: theme.colorScheme.errorContainer.withValues(alpha: 0.1),
                                          borderRadius: BorderRadius.circular(Spacing.small),
                                          border: Border.all(color: theme.colorScheme.error),
                                        ),
                                        child: Text(
                                          l10n.noUsersFoundForSelectedRoleBeforeAssigningComplain,
                                          style: theme.textTheme.bodySmall?.copyWith(
                                            color: theme.colorScheme.error,
                                          ),
                                        ),
                                      )
                                    : Column(
                                        crossAxisAlignment: CrossAxisAlignment.start,
                                        children: [
                                          _ComplaintRoleUsersMultiSelectDropDown(
                                            users: _roleUsers,
                                            selectedUserIds: _selectedUserIds,
                                            hintText: l10n.selectSpecificUsers,
                                            noDataText: l10n.noUsersFoundForSelectedRoleBeforeAssigningComplain,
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
                      ] else if (showSiteField) ...[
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
                              else
                                _buildAssigneePicker(
                                  options: _assignType == _assignTypeSiteManager ? _siteOptions : _supervisorOptions,
                                  selectedId: _assignType == _assignTypeSiteManager ? _siteId : _selectedSupervisorId,
                                  emptyText: _assignType == _assignTypeSiteSupervisor
                                      ? l10n.noSiteSupervisorForEmployeeSite
                                      : l10n.noDataFound,
                                  hintText: _assignType == _assignTypeSiteManager
                                      ? l10n.selectSiteManagement
                                      : l10n.selectSiteSupervisor,
                                  onChanged: (option) {
                                    setState(() {
                                      _assignToError = '';
                                      if (_assignType == _assignTypeSiteManager) {
                                        _siteId = option.id ?? '';
                                      } else {
                                        _selectedSupervisorId = option.id ?? '';
                                      }
                                    });
                                  },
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
                    onPressed: isSubmitDisabled ? null : _onSubmitTap,
                    child: Text(
                      widget.isReassignFlow ? l10n.reassign : l10n.approve,
                      style: theme.textTheme.bodyMedium?.copyWith(
                        color: isSubmitDisabled ? theme.colorScheme.primary : theme.colorScheme.onPrimary,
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

class ComplaintListItemShimmer extends StatelessWidget {
  const ComplaintListItemShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;

    return Container(
      decoration: BoxDecoration(
        borderRadius: BorderRadius.circular(12),
        color: colorScheme.surfaceContainerHighest,
        border: Border.all(color: colorScheme.onPrimaryContainer.applyOpacity(0.3)),
      ),
      child: const Column(
        children: [
          Padding(
            padding: PaddingValue.large,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                // Subject + Status
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Expanded(child: TextShimmer(width: 120)),
                    Gap(Spacing.small),
                    BoxShimmer(width: 60, height: 20, radius: 4),
                    Gap(Spacing.small),
                    IconShimmer(size: 20),
                  ],
                ),
                Gap(Spacing.medium),
                // User Info block
                Row(
                  children: [
                    IconShimmer(size: 48),
                    Gap(Spacing.normal),
                    Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        TextShimmer(width: 100),
                        Gap(Spacing.xSmall),
                        TextShimmer(width: 140),
                        Gap(Spacing.xSmall),
                        TextShimmer(width: 120),
                      ],
                    ),
                  ],
                ),
              ],
            ),
          ),
          CommonDivider(paddingSize: Spacing.none),
          Row(
            children: [
              Expanded(child: Center(child: TextShimmer(width: 100))),
              CommonVerticalDivider(),
              Expanded(child: Center(child: TextShimmer(width: 100))),
            ],
          ),
        ],
      ),
    );
  }
}

class SliverComplaintList extends StatelessWidget {
  const SliverComplaintList({super.key, required this.itemCount, required this.itemBuilder});

  final int itemCount;
  final NullableIndexedWidgetBuilder itemBuilder;

  @override
  Widget build(BuildContext context) {
    return SliverSafeArea(
      top: false,
      bottom: false,
      minimum: const EdgeInsets.symmetric(horizontal: Spacing.large),
      sliver: SliverList.separated(
        itemCount: itemCount,
        itemBuilder: itemBuilder,
        separatorBuilder: (context, index) => const Gap(Spacing.large),
      ),
    );
  }
}

Future<void> onDeleteTask(BuildContext context, {required VoidCallback onTap}) async {
  final localizations = context.localizations;
  await showDialog<void>(
    context: context,
    builder: (context) {
      return CustomAlertDialog(
        icon: LottieBuilder.asset(LottieFiles.delete, fit: BoxFit.cover),
        title: localizations.delete,
        description: localizations.deleteDesc,
        action: Row(
          spacing: Spacing.small,
          children: [
            Flexible(
              child: ElevatedButton(
                onPressed: () {
                  context.pop();
                },
                style: ElevatedButtonSecondaryStyle(context),
                child: Text(localizations.cancel),
              ),
            ),
            Flexible(
              child: ElevatedButton(
                onPressed: onTap,
                style: ElevatedButtonPrimaryStyle(context),
                child: Text(localizations.delete),
              ),
            ),
          ],
        ),
      );
    },
  );
}

/// filter complain dialog
Future<Map<String, dynamic>?> filterComplainDialog({
  required BuildContext context,
  required String? selectStatus,
  required List<String> siteList,
  required String? selectSite,
  String? fromDate,
  String? toDate,
  bool showSiteFilter = true,
}) async {
  final l10n = context.localizations;
  final statusOptions = [l10n.all, ...ComplaintStatus.values.map((element) => element.getLocalizedValue())];
  final siteOptions = [l10n.all, ...siteList];

  String? tempStatus = selectStatus;
  String? tempSite = selectSite;

  final fromDateController = TextEditingController(text: CommonDateFilterField.toDisplayDate(fromDate));
  final toDateController = TextEditingController(text: CommonDateFilterField.toDisplayDate(toDate));

  return await showModalBottomSheet<Map<String, dynamic>>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: Colors.transparent,
    builder: (dialogContext) {
      return StatefulBuilder(
        builder: (ctx, setState) {
          return CommonFilterBottomSheet(
            title: l10n.filter,
            subtitle: l10n.complaintList,
            onClear: () {
              if (ctx.mounted) {
                ctx.pop({'reset': true});
              }
            },
            onApply: () {
              if (ctx.mounted) {
                ctx.pop({
                  'selectStatus': tempStatus,
                  'selectSite': tempSite,
                  'fromDate': CommonDateFilterField.toApiDate(fromDateController.text),
                  'toDate': CommonDateFilterField.toApiDate(toDateController.text),
                });
              }
            },
            child: Column(
              spacing: Spacing.medium,
              mainAxisSize: MainAxisSize.min,
              children: [
                CommonDateRangeRow(
                  fromDateController: fromDateController,
                  toDateController: toDateController,
                ),
                InputFieldDecoration(
                  labelText: l10n.selectStatus,
                  child: CustomDropDown(
                    items: statusOptions,
                    value: tempStatus ?? l10n.all,
                    dropDownPadding: false,
                    onChanged: (value) => setState(() {
                      tempStatus = value == l10n.all ? null : value;
                    }),
                    hintText: '',
                  ),
                ),
                if (showSiteFilter)
                  InputFieldDecoration(
                    labelText: l10n.selectSite,
                    child: CustomDropDown(
                      dropDownPadding: false,
                      items: siteOptions,
                      value: tempSite ?? l10n.all,
                      noDataText: l10n.noSiteAvailable,
                      onChanged: (value) => setState(() {
                        tempSite = value == l10n.all ? null : value;
                      }),
                      hintText: l10n.selectSite,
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
