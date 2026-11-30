import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:intl/intl.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/employee_note_model.dart';
import 'package:security_saas/src/data/model/site_list_model.dart';
import 'package:security_saas/src/data/repository/company_repository.dart';
import 'package:security_saas/src/data/repository/guard_repository.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_event.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_state.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/edit_profile/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/widgets/profile_widgets.dart';
import 'package:security_saas/src/utils/aws_upload_file_helper.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs/circle_avatar.dart';

import 'logic/employee_notes_bloc.dart';
import 'logic/employee_notes_event.dart';
import 'logic/employee_notes_state.dart';

// ─────────────────────────────────────────────────────────────────────────────
// Screen Entry Point
// ─────────────────────────────────────────────────────────────────────────────

class EmployeeNotesScreen extends StatelessWidget {
  const EmployeeNotesScreen({super.key, this.initialSite});

  final SiteData? initialSite;

  @override
  Widget build(BuildContext context) {
    final userType = context.select<UserProfileBloc, int?>((b) => b.state.data?.userType);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((b) => b.state.rolePermissionList);
    final hasEmployeeListNotesPermission =
        userType != UserType.companyRole.value || rolePermissionList.contains(RolePermissionEnum.employeeListNotes.key);
    if (!hasEmployeeListNotesPermission) {
      return const _EmployeeNotesDenied();
    }

    return BlocProvider<EmployeeNotesBloc>(
      create: (context) {
        final bloc = EmployeeNotesBloc(
          companyRepository: RepositoryProvider.of<CompanyRepository>(context),
          guardRepository: RepositoryProvider.of<GuardRepository>(context),
          amazonRepository: RepositoryProvider.of<AmazonRepository>(context),
          loggedInUserType: userType,
          initialSite: initialSite,
          hasEmployeeListNotesPermission: hasEmployeeListNotesPermission,
        );
        if (userType != UserType.guard.value && userType != UserType.siteSupervisor.value) {
          bloc
            ..add(const GetGuardsList())
            ..add(const GetSitesList());
        } else if (userType != UserType.guard.value) {
          bloc.add(const GetGuardsList());
        }
        return bloc;
      },
      child: const _EmployeeNotesView(),
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Main View
// ─────────────────────────────────────────────────────────────────────────────

class _EmployeeNotesDenied extends StatefulWidget {
  const _EmployeeNotesDenied();

  @override
  State<_EmployeeNotesDenied> createState() => _EmployeeNotesDeniedState();
}

class _EmployeeNotesDeniedState extends State<_EmployeeNotesDenied> {
  @override
  void initState() {
    super.initState();
    final userType = context.read<UserProfileBloc>().state.data?.userType;
    if (userType == UserType.companyRole.value) {
      context.read<UserProfileBloc>().add(const GetRolePermission());
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: CustomAppBar(title: context.localizations.notes),
      body: const AccessDeniedView(),
    );
  }
}

class _EmployeeNotesView extends StatefulWidget {
  const _EmployeeNotesView();

  @override
  State<_EmployeeNotesView> createState() => _EmployeeNotesViewState();
}

class _EmployeeNotesViewState extends State<_EmployeeNotesView> {
  late final TextEditingController _searchController;

  @override
  void initState() {
    super.initState();
    _searchController = TextEditingController();
    final userType = context.read<UserProfileBloc>().state.data?.userType;
    if (userType == UserType.companyRole.value) {
      context.read<UserProfileBloc>().add(const GetRolePermission());
    }
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  void _openAddSheet(BuildContext context, EmployeeNotesBloc bloc) {
    _AddEditNoteBottomSheet.show(context, bloc: bloc);
  }

  void _openEditSheet(BuildContext context, EmployeeNotesBloc bloc, EmployeeNoteData note) {
    _AddEditNoteBottomSheet.show(context, bloc: bloc, note: note);
  }

  Future<void> _confirmDelete(BuildContext context, EmployeeNotesBloc bloc, EmployeeNoteData note) async {
    final l10n = context.localizations;
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => CustomAlertDialog(
        title: l10n.deleteNoteTitle,
        descriptionWidget: Text('${l10n.deleteNoteConfirmLabel}\n"${note.title ?? ''}"', textAlign: TextAlign.center),
        action: Row(
          children: [
            Expanded(
              child: OutlinedButton(onPressed: () => Navigator.pop(ctx, false), child: Text(l10n.cancel)),
            ),
            const Gap(Spacing.small),
            Expanded(
              child: ElevatedButton(
                onPressed: () => Navigator.pop(ctx, true),
                style: ElevatedButton.styleFrom(backgroundColor: Theme.of(ctx).colorScheme.error),
                child: Text(l10n.delete, style: const TextStyle(color: Colors.white)),
              ),
            ),
          ],
        ),
      ),
    );
    if (confirmed == true && context.mounted) {
      bloc.add(DeleteNote(note.id!));
    }
  }

  @override
  Widget build(BuildContext context) {
    final bloc = context.read<EmployeeNotesBloc>();
    final userType = context.select<UserProfileBloc, int?>((b) => b.state.data?.userType);
    final currentUserId = context.select<UserProfileBloc, String?>((b) => b.state.data?.id);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((b) => b.state.rolePermissionList);
    final isSiteUser = userType == UserType.siteSupervisor.value;
    final isCompany = userType == UserType.company.value;
    final isGuard = userType == UserType.guard.value;
    final canListNotes =
        userType != UserType.companyRole.value || rolePermissionList.contains(RolePermissionEnum.employeeListNotes.key);
    if (!canListNotes) {
      return Scaffold(appBar: CustomAppBar(title: context.localizations.notes), body: const AccessDeniedView());
    }

    return BlocListener<UserProfileBloc, UserProfileState>(
      listenWhen: (prev, curr) => prev.rolePermissionList != curr.rolePermissionList,
      listener: (context, userProfileState) {
        final uType = userProfileState.data?.userType;
        final isSup = uType == UserType.companyRole.value;
        final hasPerm =
            !isSup || userProfileState.rolePermissionList.contains(RolePermissionEnum.employeeListNotes.key);
        bloc.add(UpdatePermissionStatus(hasPerm));
      },
      child: BlocBuilder<EmployeeNotesBloc, PaginationListState<EmployeeNoteData>>(
        builder: (context, state) {
          final s = state as EmployeeNotesState;
          final activeTabs = bloc.getActiveTabs();
          final tabLength = activeTabs.length;
          final currentTab = activeTabs.isNotEmpty && s.currentTab < activeTabs.length
              ? activeTabs[s.currentTab]
              : UserType.guard;

          final content = Scaffold(
            appBar: CustomAppBar(title: context.localizations.notes),
            body: SafeArea(
              child: Column(
                children: [
                  if (tabLength > 1)
                    Padding(
                      padding: const EdgeInsets.symmetric(horizontal: Spacing.large, vertical: Spacing.small),
                      child: FillTabBar(
                        isScrollable: true,
                        labelPadding: const EdgeInsets.symmetric(horizontal: Spacing.large),
                        onTap: (index) => bloc.add(ChangeTab(index)),
                        tabs: activeTabs.map((t) => Tab(text: _tabLabel(context, t))).toList(),
                      ),
                    ),
                  Padding(
                    padding: const EdgeInsets.symmetric(horizontal: Spacing.large, vertical: Spacing.small),
                    child: SearchTextField(
                      controller: _searchController,
                      onChanged: (v) => bloc.add(SearchEmployeeNotes(v)),
                    ),
                  ),
                  Expanded(
                    child: Builder(
                      builder: (context) {
                        // Shimmer only on initial load (when list is empty)
                        if (s.loading && s.data.isEmpty) {
                          return ListView.separated(
                            padding: const EdgeInsets.symmetric(horizontal: Spacing.large),
                            itemCount: 6,
                            separatorBuilder: (_, _) => const Gap(Spacing.normal),
                            itemBuilder: (_, _) => const _NoteCardShimmer(),
                          );
                        }

                        if (s.data.isEmpty) {
                          return EmptyDataView(
                            icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
                            title: context.localizations.noNotesFound,
                            description:
                                (userType == UserType.company.value && currentTab == UserType.company) ||
                                    (userType == UserType.siteSupervisor.value && currentTab == UserType.siteSupervisor)
                                ? context.localizations.tapPlusToCreateNote
                                : context.localizations.noComplaintListFoundDesc,
                          );
                        }

                        final showLoadMore = !s.reachAtEnd && s.data.isNotEmpty && !s.loading;

                        return RefreshIndicator(
                          onRefresh: () async => bloc.add(const RefreshPaginationList()),
                          child: LoadMoreListener(
                            onScrollToEnd: () => bloc.add(const LoadMorePaginationList()),
                            child: ListView.separated(
                              physics: const AlwaysScrollableScrollPhysics(),
                              padding: const EdgeInsets.symmetric(horizontal: Spacing.large, vertical: Spacing.small),
                              itemCount: s.data.length + (showLoadMore ? 1 : 0),
                              separatorBuilder: (_, _) => const Gap(Spacing.normal),
                              itemBuilder: (context, index) {
                                if (index == s.data.length) {
                                  return const Padding(
                                    padding: EdgeInsets.symmetric(vertical: Spacing.medium),
                                    child: Center(child: LoadingIndicator(size: 30)),
                                  );
                                }
                                final note = s.data[index];
                                final isOwnNote =
                                    currentUserId != null &&
                                    currentUserId.isNotEmpty &&
                                    note.creatorId == currentUserId;
                                final isAdminOrSubAdmin =
                                    userType == UserType.admin.value || userType == UserType.subAdmin.value;
                                final canEdit = isOwnNote || isAdminOrSubAdmin;
                                final canDelete = isOwnNote || isAdminOrSubAdmin;

                                return _NoteCard(
                                  note: note,
                                  currentTab: currentTab,
                                  onEdit: canEdit ? () => _openEditSheet(context, bloc, note) : null,
                                  onDelete: canDelete ? () => _confirmDelete(context, bloc, note) : null,
                                );
                              },
                            ),
                          ),
                        );
                      },
                    ),
                  ),
                ],
              ),
            ),
            floatingActionButton:
                ((isCompany && currentTab == UserType.company) ||
                        (isSiteUser && currentTab == UserType.siteSupervisor) ||
                        isGuard)
                ? CommonFloatingButton(onPressed: () => _openAddSheet(context, bloc))
                : null,
          );

          return tabLength > 1
              ? DefaultTabController(key: ValueKey(tabLength), length: tabLength, child: content)
              : content;
        },
      ),
    );
  }
}

String _tabLabel(BuildContext context, UserType type) {
  switch (type) {
    case UserType.subAdmin:
      return context.localizations.subAdmin;
    case UserType.company:
      return context.localizations.companyLabel;
    case UserType.siteManagement:
      return context.localizations.sitesManagement;
    case UserType.siteSupervisor:
      return context.localizations.siteSupervisor;
    case UserType.guard:
      return context.localizations.employee;
    default:
      return type.name;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Note Card
// ─────────────────────────────────────────────────────────────────────────────

class _NoteCard extends StatelessWidget {
  const _NoteCard({required this.note, required this.currentTab, this.onEdit, this.onDelete});

  final EmployeeNoteData note;
  final UserType currentTab;
  final VoidCallback? onEdit;
  final VoidCallback? onDelete;

  bool get _hasAttachments => note.document != null && note.document!.isNotEmpty;

  @override
  Widget build(BuildContext context) {
    final cs = context.colorScheme;
    final tt = context.textTheme;
    final loggedInUserType = context.select<UserProfileBloc, int?>((b) => b.state.data?.userType);

    final List<Widget> badges = [];

    // Date Badge
    final dateStr = note.date != null
        ? DateFormat('dd MMM yyyy').format(note.date!)
        : note.createdAt != null
        ? DateFormat('dd MMM yyyy').format(note.createdAt!)
        : null;
    if (dateStr != null) {
      badges.add(_MetadataBadge(icon: Icons.calendar_today_outlined, label: dateStr, color: cs.onPrimaryContainer));
    }

    // Creator Info Badge (shows Creator Name with distinct icons for Company vs Supervisor vs Guard)
    final creatorName = note.createdBy?.name ?? note.userId?.name ?? note.companyName;
    final creatorUserType = note.createdBy?.userType ?? note.createdByType ?? note.userType;

    if (creatorName != null && creatorName.isNotEmpty) {
      IconData creatorIcon = Icons.person_outline;

      if (creatorUserType == UserType.companyRole.value) {
        creatorIcon = Icons.supervisor_account_outlined;
      } else if (creatorUserType == UserType.company.value) {
        creatorIcon = Icons.business_outlined;
      } else if (creatorUserType == UserType.guard.value) {
        creatorIcon = Icons.badge_outlined;
      } else if (creatorUserType == UserType.admin.value || creatorUserType == UserType.subAdmin.value) {
        creatorIcon = Icons.admin_panel_settings_outlined;
      }

      badges.add(_MetadataBadge(icon: creatorIcon, label: creatorName, color: cs.onPrimaryContainer));
    }

    // Site Badge (only for Site tab, and hidden if logged in as Site or if same as creator name)
    final siteDisplayName = note.siteId?.name ?? note.siteName;
    final showSiteBadge =
        (currentTab == UserType.siteManagement || currentTab == UserType.siteSupervisor) &&
        loggedInUserType != UserType.siteSupervisor.value &&
        siteDisplayName != null &&
        siteDisplayName.isNotEmpty &&
        siteDisplayName != creatorName;
    if (showSiteBadge) {
      badges.add(_MetadataBadge(icon: Icons.storefront_outlined, label: siteDisplayName, color: cs.onPrimaryContainer));
    }

    // Employee Badge (only for Employee/Guard tab, and hidden if logged in as Guard or if same as creator name)
    final employeeDisplayName = note.guardId?.name ?? note.guardName;
    final showEmployeeBadge =
        currentTab == UserType.guard &&
        loggedInUserType != UserType.guard.value &&
        employeeDisplayName != null &&
        employeeDisplayName.isNotEmpty &&
        employeeDisplayName != creatorName;
    if (showEmployeeBadge) {
      badges.add(_MetadataBadge(icon: Icons.badge_outlined, label: employeeDisplayName, color: cs.onPrimaryContainer));
    }

    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: CommonCard(
          child: Padding(
            padding: const EdgeInsets.all(Spacing.normal),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                // Top row: Avatar + Title + Action buttons
                Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const CommonCircleAvatarIcon(iconAsset: SvgIcons.icnNote),
                    const Gap(Spacing.normal),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            note.title ?? '—',
                            style: tt.titleMedium?.copyWith(fontWeight: FontWeight.w700, height: 1.3),
                            maxLines: 2,
                            overflow: TextOverflow.ellipsis,
                          ),
                          if (badges.isNotEmpty) ...[
                            const Gap(Spacing.xSmall),
                            Wrap(spacing: 6, runSpacing: 4, children: badges),
                          ],
                        ],
                      ),
                    ),
                    if (onEdit != null || onDelete != null) ...[
                      const Gap(Spacing.small),
                      Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          if (onEdit != null)
                            _IconChipButton(icon: Icons.edit_outlined, color: cs.onPrimaryContainer, onTap: onEdit!),
                          if (onEdit != null && onDelete != null) const Gap(6),
                          if (onDelete != null)
                            _IconChipButton(icon: Icons.delete_outline_rounded, color: cs.error, onTap: onDelete!),
                        ],
                      ),
                    ],
                  ],
                ),

                // Description
                if (note.description != null && note.description!.isNotEmpty) ...[
                  const CommonDivider(paddingSize: Spacing.small),
                  Text(
                    note.description!,
                    style: tt.bodySmall?.copyWith(color: cs.onSurfaceVariant, height: 1.5),
                    maxLines: 3,
                    overflow: TextOverflow.ellipsis,
                  ),
                ],

                // Attachments — display only, no tap
                if (_hasAttachments) ...[
                  const CommonDivider(paddingSize: Spacing.small),
                  Row(
                    children: [
                      Icon(Icons.attach_file_rounded, size: 13, color: cs.onPrimaryContainer),
                      const Gap(4),
                      Text(
                        context.localizations.attachmentCount(note.document!.length),
                        style: tt.labelSmall?.copyWith(color: cs.onSurfaceVariant, fontWeight: FontWeight.w500),
                      ),
                    ],
                  ),
                  const Gap(Spacing.small),
                  BuildFileGrid(
                    selectImageList: note.document!,
                    showUploadFileButton: false,
                    showRemoveImageButton: false,
                    onAddMoreDocuments: () {},
                    onRemoveFile: (_) {},
                    onDocumentTap: (filePath) =>
                        context.push('${GoRouterState.of(context).uri.path}/document-view', extra: filePath),
                  ),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Attachment Preview Bottom Sheet (no navigation)
// ─────────────────────────────────────────────────────────────────────────────

class _AttachmentPreviewSheet extends StatelessWidget {
  const _AttachmentPreviewSheet({required this.filePath});

  final String filePath;

  static void show(BuildContext context, String filePath) {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (_) => _AttachmentPreviewSheet(filePath: filePath),
    );
  }

  bool get _isImage {
    final lower = filePath.toLowerCase();
    return lower.endsWith('.jpg') ||
        lower.endsWith('.jpeg') ||
        lower.endsWith('.png') ||
        lower.endsWith('.webp') ||
        lower.endsWith('.gif');
  }

  @override
  Widget build(BuildContext context) {
    final cs = context.colorScheme;
    final tt = context.textTheme;
    final fileName = filePath.split('/').last.split('?').first;

    return Container(
      margin: const EdgeInsets.symmetric(horizontal: Spacing.medium, vertical: Spacing.xLarge),
      decoration: BoxDecoration(color: cs.surface, borderRadius: BorderRadius.circular(20)),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          const _SheetHandle(),
          Padding(
            padding: const EdgeInsets.fromLTRB(Spacing.large, Spacing.small, Spacing.large, Spacing.large),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(context.localizations.documents, style: tt.titleMedium?.copyWith(fontWeight: FontWeight.bold)),
                const Gap(Spacing.medium),
                if (_isImage)
                  ClipRRect(
                    borderRadius: BorderRadius.circular(12),
                    child: CachedNetworkOrFileImage(filePath: filePath),
                  )
                else
                  Container(
                    padding: const EdgeInsets.all(Spacing.xLarge),
                    decoration: BoxDecoration(
                      color: cs.primaryContainer.applyOpacity(0.2),
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Column(
                      children: [
                        Icon(Icons.picture_as_pdf_rounded, size: 48, color: cs.error),
                        const Gap(Spacing.small),
                        Text(
                          fileName,
                          style: tt.bodyMedium?.copyWith(fontWeight: FontWeight.w600),
                          textAlign: TextAlign.center,
                          maxLines: 2,
                          overflow: TextOverflow.ellipsis,
                        ),
                      ],
                    ),
                  ),
                const Gap(Spacing.medium),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// Simple cached network or local file image
class CachedNetworkOrFileImage extends StatelessWidget {
  const CachedNetworkOrFileImage({super.key, required this.filePath});

  final String filePath;

  @override
  Widget build(BuildContext context) {
    final baseUrl = AppEnvironment.fromDartEnvironment().imageBaseUrl;
    final isRemote = filePath.startsWith('http') || !filePath.contains('/');
    final url = isRemote ? '$baseUrl$filePath' : filePath;

    return Image.network(
      url,
      fit: BoxFit.contain,
      errorBuilder: (context, error, stackTrace) => const Icon(Icons.broken_image_rounded, size: 48),
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Add / Edit Bottom Sheet — fires bloc event directly
// ─────────────────────────────────────────────────────────────────────────────

class _AddEditNoteBottomSheet extends StatefulWidget {
  const _AddEditNoteBottomSheet({required this.bloc, this.note});

  final EmployeeNotesBloc bloc;
  final EmployeeNoteData? note;

  static void show(BuildContext context, {required EmployeeNotesBloc bloc, EmployeeNoteData? note}) {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (_) => BlocProvider.value(
        value: bloc,
        child: _AddEditNoteBottomSheet(bloc: bloc, note: note),
      ),
    );
  }

  @override
  State<_AddEditNoteBottomSheet> createState() => _AddEditNoteBottomSheetState();
}

class _AddEditNoteBottomSheetState extends State<_AddEditNoteBottomSheet> {
  late final TextEditingController _titleCtrl;
  late final TextEditingController _descCtrl;
  final List<dynamic> _files = [];
  final _formKey = GlobalKey<FormState>();

  bool get _isEdit => widget.note != null;

  @override
  void initState() {
    super.initState();
    _titleCtrl = TextEditingController(text: widget.note?.title ?? '');
    _descCtrl = TextEditingController(text: widget.note?.description ?? '');
    if (widget.note?.document?.isNotEmpty == true) {
      _files.addAll(widget.note!.document!);
    }
  }

  @override
  void dispose() {
    _titleCtrl.dispose();
    _descCtrl.dispose();
    super.dispose();
  }

  /// Fire bloc event directly — sheet stays open until [isSubmitting] → false
  void _submit(bool isSubmitting) {
    if (isSubmitting) return;
    if (!(_formKey.currentState?.validate() ?? false)) return;

    final date = _isEdit && widget.note?.date != null
        ? widget.note!.date!.toIso8601String()
        : DateTime.now().toIso8601String();

    if (_isEdit) {
      widget.bloc.add(
        UpdateNote(
          noteId: widget.note!.id!,
          title: _titleCtrl.text.trim(),
          description: _descCtrl.text.trim(),
          date: date,
          documents: _files,
        ),
      );
    } else {
      widget.bloc.add(
        AddNote(title: _titleCtrl.text.trim(), description: _descCtrl.text.trim(), date: date, documents: _files),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final cs = context.colorScheme;
    final tt = context.textTheme;
    final l10n = context.localizations;

    return BlocConsumer<EmployeeNotesBloc, PaginationListState<EmployeeNoteData>>(
      listenWhen: (prev, curr) {
        final p = prev as EmployeeNotesState;
        final c = curr as EmployeeNotesState;
        // When isSubmitting flips from true → false: API done → close sheet
        return p.isSubmitting && !c.isSubmitting;
      },
      listener: (context, state) {
        if (Navigator.of(context).canPop()) Navigator.of(context).pop();
      },
      buildWhen: (prev, curr) {
        final p = prev as EmployeeNotesState;
        final c = curr as EmployeeNotesState;
        return p.isSubmitting != c.isSubmitting;
      },
      builder: (context, state) {
        final isSubmitting = (state as EmployeeNotesState).isSubmitting;

        final keyboardInset = MediaQuery.viewInsetsOf(context).bottom;
        final safeBottom = MediaQuery.viewPaddingOf(context).bottom;
        return Padding(
          padding: EdgeInsets.only(bottom: keyboardInset > 0 ? keyboardInset : safeBottom),
          child: Container(
            margin: const EdgeInsets.symmetric(horizontal: Spacing.medium, vertical: Spacing.large),
            decoration: BoxDecoration(color: cs.surface, borderRadius: BorderRadius.circular(20)),
            child: SingleChildScrollView(
              child: Padding(
                padding: const EdgeInsets.all(Spacing.large),
                child: Form(
                  key: _formKey,
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      // Header row
                      Row(
                        children: [
                          GestureDetector(
                            onTap: isSubmitting ? null : () => Navigator.pop(context),
                            child: Icon(
                              Icons.arrow_back_ios_new_rounded,
                              size: 18,
                              color: isSubmitting ? cs.onSurface.applyOpacity(0.3) : cs.onSurface,
                            ),
                          ),
                          Expanded(
                            child: Text(
                              _isEdit ? l10n.editCompanyNoteLabel : l10n.addCompanyNoteLabel,
                              textAlign: TextAlign.center,
                              style: tt.titleMedium?.copyWith(fontWeight: FontWeight.bold),
                            ),
                          ),
                          const SizedBox(width: 18),
                        ],
                      ),
                      const Gap(Spacing.large),

                      // Title field
                      InputFieldDecoration(
                        labelText: l10n.title,
                        isRequired: true,
                        child: CommonTextField(
                          controller: _titleCtrl,
                          textCapitalization: TextCapitalization.sentences,
                          hintText: '${l10n.pleaseEnterTitle.toLowerCase()}...',
                          validator: (v) => (v == null || v.trim().isEmpty) ? l10n.pleaseEnterTitle : null,
                        ),
                      ),
                      const Gap(Spacing.medium),

                      // Description field
                      InputFieldDecoration(
                        labelText: l10n.description,
                        isRequired: true,
                        child: CommonTextField(
                          controller: _descCtrl,
                          hintText: '${l10n.pleaseEnterDescription.toLowerCase()}...',
                          maxLines: 4,
                          validator: (v) => (v == null || v.trim().isEmpty) ? l10n.pleaseEnterDescription : null,
                        ),
                      ),
                      const Gap(Spacing.medium),

                      // Attachments field
                      InputFieldDecoration(
                        labelText: l10n.documentsAttachments,
                        child: _files.isNotEmpty
                            ? BuildFileGrid(
                                selectImageList: _files,
                                onRemoveFile: (i) {
                                  if (!isSubmitting) setState(() => _files.removeAt(i));
                                },
                                onAddMoreDocuments: () => _pickFiles(context, isSubmitting),
                                onDocumentTap: (path) => _AttachmentPreviewSheet.show(context, path),
                              )
                            : _FileUploadPlaceholder(onTap: () => _pickFiles(context, isSubmitting)),
                      ),
                      const Gap(Spacing.xLarge),

                      // Submit button — shows loader during API call
                      SizedBox(
                        width: double.infinity,
                        child: ElevatedButton(
                          onPressed: isSubmitting ? null : () => _submit(isSubmitting),
                          style: ElevatedButtonPrimaryStyle(context),
                          child: isSubmitting
                              ? SizedBox(
                                  height: 20,
                                  width: 20,
                                  child: CircularProgressIndicator(
                                    strokeWidth: 2.5,
                                    valueColor: AlwaysStoppedAnimation<Color>(cs.onPrimary),
                                  ),
                                )
                              : Text(_isEdit ? l10n.updateNoteLabel : l10n.addCompanyNoteLabel),
                        ),
                      ),
                      const Gap(Spacing.medium),
                    ],
                  ),
                ),
              ),
            ),
          ),
        );
      },
    );
  }

  void _pickFiles(BuildContext context, bool isSubmitting) {
    if (isSubmitting) return;
    if (_files.length >= 5) {
      showErrorMessage(context: context, content: context.localizations.fileCountLimit(5));
      return;
    }
    storagePermission(context, () async {
      final picked = await pickFiles(
        context: context,
        allowedExtensions: ['pdf', 'jpeg', 'jpg', 'png', 'webp'],
        allowMultiple: true,
        maxFileSizeMb: 30,
        maxFilesCount: 5,
        currentFileCount: _files.length,
      );
      if (context.mounted && picked.isNotEmpty) {
        setState(() => _files.addAll(picked));
      }
    });
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// File Upload Placeholder
// ─────────────────────────────────────────────────────────────────────────────

class _FileUploadPlaceholder extends StatelessWidget {
  const _FileUploadPlaceholder({required this.onTap});

  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final cs = context.colorScheme;
    final tt = context.textTheme;
    final l10n = context.localizations;

    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(12),
      child: Container(
        width: double.infinity,
        padding: const EdgeInsets.symmetric(vertical: Spacing.xLarge),
        decoration: BoxDecoration(
          border: Border.all(color: cs.onPrimaryContainer, style: BorderStyle.solid),
          borderRadius: BorderRadius.circular(12),
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            SvgImageFromAsset.square(SvgIcons.icnUploadImage, color: cs.primary, size: 28),
            const Gap(Spacing.small),
            Text(
              l10n.selectFile,
              style: tt.bodyMedium?.copyWith(fontWeight: FontWeight.w600, color: cs.onSurface),
            ),
            const Gap(4),
            Text(l10n.maxFiles(5), style: tt.labelSmall?.copyWith(color: cs.onSurfaceVariant)),
            const Gap(2),
            Text(
              l10n.filesSupported('PNG, JPG, JPEG, WEBP, PDF'),
              style: tt.labelSmall?.copyWith(color: cs.onSurfaceVariant, fontSize: 10),
            ),
          ],
        ),
      ),
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Small Icon Chip Button
// ─────────────────────────────────────────────────────────────────────────────

class _IconChipButton extends StatelessWidget {
  const _IconChipButton({required this.icon, required this.color, required this.onTap});

  final IconData icon;
  final Color color;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(8),
      child: Container(
        padding: const EdgeInsets.all(10),
        decoration: BoxDecoration(color: color.applyOpacity(0.08), borderRadius: BorderRadius.circular(8)),
        child: Icon(icon, size: 16, color: color),
      ),
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Metadata Badge
// ─────────────────────────────────────────────────────────────────────────────

class _MetadataBadge extends StatelessWidget {
  const _MetadataBadge({required this.icon, required this.label, required this.color});

  final IconData icon;
  final String label;
  final Color color;

  @override
  Widget build(BuildContext context) {
    final tt = context.textTheme;

    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 4),
      decoration: BoxDecoration(
        color: color.applyOpacity(0.06),
        borderRadius: BorderRadius.circular(6),
        border: Border.all(color: color.applyOpacity(0.15), width: 1),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          Icon(icon, size: 12, color: color),
          const Gap(4),
          Flexible(
            child: Text(
              label,
              style: tt.labelSmall?.copyWith(color: color, fontWeight: FontWeight.w600, fontSize: 10),
              overflow: TextOverflow.ellipsis,
            ),
          ),
        ],
      ),
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Note Card Shimmer
// ─────────────────────────────────────────────────────────────────────────────

class _NoteCardShimmer extends StatelessWidget {
  const _NoteCardShimmer();

  @override
  Widget build(BuildContext context) {
    final cs = context.colorScheme;
    final w = MediaQuery.sizeOf(context).width;

    return Card(
      elevation: 0,
      color: cs.surface,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(14),
        side: BorderSide(color: cs.onPrimaryContainer.applyOpacity(0.4)),
      ),
      clipBehavior: Clip.antiAlias,
      child: Container(
        decoration: BoxDecoration(
          border: Border(left: BorderSide(color: cs.onPrimaryContainer.applyOpacity(0.4), width: 4)),
        ),
        child: Padding(
          padding: const EdgeInsets.all(Spacing.medium),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Expanded(
                    child: TextShimmer(width: w * 0.45),
                  ),
                  const Gap(Spacing.small),
                  const Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      BoxShimmer(width: 32, height: 32, radius: 8),
                      Gap(6),
                      BoxShimmer(width: 32, height: 32, radius: 8),
                    ],
                  ),
                ],
              ),
              const Gap(8),
              const Row(
                children: [
                  BoxShimmer(width: 90, height: 22, radius: 6),
                  Gap(8),
                  BoxShimmer(width: 110, height: 22, radius: 6),
                ],
              ),
              const Gap(14),
              const TextShimmer(width: 75),
              const Gap(4),
              TextShimmer(width: w * 0.75),
              const Gap(4),
              TextShimmer(width: w * 0.5),
            ],
          ),
        ),
      ),
    );
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Bottom Sheet Handle
// ─────────────────────────────────────────────────────────────────────────────

class _SheetHandle extends StatelessWidget {
  const _SheetHandle();

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(top: Spacing.medium, bottom: Spacing.small),
      child: Center(
        child: Container(
          width: 40,
          height: 4,
          decoration: BoxDecoration(
            color: context.colorScheme.onSurfaceVariant.applyOpacity(0.3),
            borderRadius: BorderRadius.circular(2),
          ),
        ),
      ),
    );
  }
}
