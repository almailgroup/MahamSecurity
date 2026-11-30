import 'dart:async';

import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/data/model/grace_config_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/settings/option/attendance_grace/logic/attendance_grace_settings_cubit.dart';
import 'package:security_saas/src/presentation/ui/settings/option/attendance_grace/widgets/grace_widgets.dart';

double _sheetBottomPadding(BuildContext context) {
  final keyboard = MediaQuery.viewInsetsOf(context).bottom;
  final safeArea = MediaQuery.viewPaddingOf(context).bottom;
  final inset = keyboard > safeArea ? keyboard : safeArea;
  return inset + Spacing.xLarge;
}

Future<void> showGraceMinutesSheet(
  BuildContext context, {
  required String scopeType,
  String? targetId,
  String? targetName,
  String? configId,
  required int lateMinutes,
  required int earlyMinutes,
}) {
  final cubit = context.read<AttendanceGraceSettingsCubit>();
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    backgroundColor: context.colorScheme.surface,
    shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(16))),
    builder: (sheetContext) => BlocProvider.value(
      value: cubit,
      child: _GraceMinutesSheet(
        scopeType: scopeType,
        targetId: targetId,
        targetName: targetName,
        configId: configId,
        lateMinutes: lateMinutes,
        earlyMinutes: earlyMinutes,
      ),
    ),
  );
}

Future<void> showGroupFormSheet(BuildContext context, {GuardGroupItem? group}) {
  final cubit = context.read<AttendanceGraceSettingsCubit>();
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    backgroundColor: context.colorScheme.surface,
    shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(16))),
    builder: (sheetContext) => BlocProvider.value(value: cubit, child: _GroupFormSheet(group: group)),
  );
}

Future<void> showGroupMembersSheet(BuildContext context, {required GuardGroupItem group}) {
  final cubit = context.read<AttendanceGraceSettingsCubit>();
  return showModalBottomSheet<void>(
    context: context,
    isScrollControlled: true,
    backgroundColor: context.colorScheme.surface,
    shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(16))),
    builder: (sheetContext) => BlocProvider.value(value: cubit, child: _GroupMembersSheet(group: group)),
  );
}

class _GraceMinutesSheet extends StatefulWidget {
  const _GraceMinutesSheet({
    required this.scopeType,
    required this.lateMinutes,
    required this.earlyMinutes,
    this.targetId,
    this.targetName,
    this.configId,
  });

  final String scopeType;
  final String? targetId;
  final String? targetName;
  final String? configId;
  final int lateMinutes;
  final int earlyMinutes;

  @override
  State<_GraceMinutesSheet> createState() => _GraceMinutesSheetState();
}

class _GraceMinutesSheetState extends State<_GraceMinutesSheet> {
  late final TextEditingController _lateController;
  late final TextEditingController _earlyController;
  final _formKey = GlobalKey<FormState>();
  GraceNamedOption? _selected;
  bool _saving = false;

  bool get _requireTarget => widget.scopeType != GraceScope.company && (widget.targetId == null || widget.targetId!.isEmpty);

  @override
  void initState() {
    super.initState();
    _lateController = TextEditingController(text: '${widget.lateMinutes}');
    _earlyController = TextEditingController(text: '${widget.earlyMinutes}');
    if (widget.targetId != null && widget.targetId!.isNotEmpty) {
      _selected = GraceNamedOption(id: widget.targetId!, name: widget.targetName ?? '');
    }
  }

  @override
  void dispose() {
    _lateController.dispose();
    _earlyController.dispose();
    super.dispose();
  }

  String _title(AppLocalizations l10n) {
    final name = widget.targetName ?? _selected?.name ?? '';
    final siteSupervisorTrack = context.read<AttendanceGraceSettingsCubit>().state.siteSupervisorTrack;
    return switch (widget.scopeType) {
      GraceScope.site => name.isEmpty ? l10n.graceAddSiteGraceTitle : l10n.graceSiteOverrideNamed(name),
      GraceScope.group => name.isEmpty ? l10n.graceAddGroupGraceTitle : l10n.graceGroupOverrideNamed(name),
      GraceScope.guard => name.isEmpty
          ? (siteSupervisorTrack ? l10n.graceAddGuardOverrideSiteSupervisor : l10n.graceAddGuardGraceTitle)
          : l10n.graceGuardOverrideNamed(name),
      _ => l10n.graceCompanyPolicyTitle,
    };
  }

  String? _minutesValidator(String? value, AppLocalizations l10n) {
    final parsed = int.tryParse(value?.trim() ?? '');
    if (parsed == null || parsed < 0 || parsed > 240) return l10n.graceMinutesRange;
    return null;
  }

  Future<void> _save() async {
    final l10n = context.localizations;
    if (_requireTarget && (_selected == null || _selected!.id.isEmpty)) {
      showErrorMessage(context: context, content: l10n.graceTargetRequired);
      return;
    }
    if (!(_formKey.currentState?.validate() ?? false)) return;
    setState(() => _saving = true);
    final saved = await context.read<AttendanceGraceSettingsCubit>().saveGrace(
      scopeType: widget.scopeType,
      targetId: _selected?.id,
      configId: widget.configId,
      lateCheckInTime: int.parse(_lateController.text.trim()),
      earlyCheckOutTime: int.parse(_earlyController.text.trim()),
    );
    if (!mounted) return;
    setState(() => _saving = false);
    if (saved) Navigator.of(context).pop();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    return SingleChildScrollView(
      padding: EdgeInsets.fromLTRB(Spacing.medium, Spacing.medium, Spacing.medium, _sheetBottomPadding(context)),
      child: Form(
        key: _formKey,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(_title(l10n), style: context.textTheme.titleMedium),
            const Gap(Spacing.medium),
            if (_requireTarget) ...[
              GraceTargetPicker(
                scopeType: widget.scopeType,
                selected: _selected,
                label: l10n.graceSelectTarget(_targetLabel(l10n)),
                onSelected: (option) => setState(() => _selected = option),
              ),
              const Gap(Spacing.medium),
            ],
            CommonTextField(
              controller: _lateController,
              inputFieldLabel: l10n.graceLateField,
              keyboardType: TextInputType.number,
              inputFormatters: [FilteringTextInputFormatter.digitsOnly],
              validator: (value) => _minutesValidator(value, l10n),
            ),
            const Gap(Spacing.xSmall),
            Text(
              l10n.graceLateFieldHelp,
              style: context.textTheme.bodySmall?.copyWith(color: context.colorScheme.onSurface.applyOpacity(0.7)),
            ),
            const Gap(Spacing.medium),
            CommonTextField(
              controller: _earlyController,
              inputFieldLabel: l10n.graceEarlyField,
              keyboardType: TextInputType.number,
              inputFormatters: [FilteringTextInputFormatter.digitsOnly],
              validator: (value) => _minutesValidator(value, l10n),
            ),
            const Gap(Spacing.xSmall),
            Text(
              l10n.graceEarlyFieldHelp,
              style: context.textTheme.bodySmall?.copyWith(color: context.colorScheme.onSurface.applyOpacity(0.7)),
            ),
            const Gap(Spacing.large),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton(
                onPressed: _saving ? null : _save,
                child: Text(l10n.save),
              ),
            ),
          ],
        ),
      ),
    );
  }

  String _targetLabel(AppLocalizations l10n) {
    final siteSupervisorTrack = context.read<AttendanceGraceSettingsCubit>().state.siteSupervisorTrack;
    return switch (widget.scopeType) {
      GraceScope.site => l10n.siteName,
      GraceScope.group => l10n.graceGroup,
      _ => siteSupervisorTrack ? l10n.siteSupervisor : l10n.employee,
    };
  }
}

class _GroupFormSheet extends StatefulWidget {
  const _GroupFormSheet({this.group});

  final GuardGroupItem? group;

  @override
  State<_GroupFormSheet> createState() => _GroupFormSheetState();
}

class _GroupFormSheetState extends State<_GroupFormSheet> {
  late final TextEditingController _nameController;
  late final TextEditingController _descriptionController;
  final _formKey = GlobalKey<FormState>();
  bool _saving = false;

  @override
  void initState() {
    super.initState();
    _nameController = TextEditingController(text: widget.group?.name ?? '');
    _descriptionController = TextEditingController(text: widget.group?.description ?? '');
  }

  @override
  void dispose() {
    _nameController.dispose();
    _descriptionController.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    if (!(_formKey.currentState?.validate() ?? false)) return;
    setState(() => _saving = true);
    final saved = await context.read<AttendanceGraceSettingsCubit>().saveGroup(
      id: widget.group?.id,
      name: _nameController.text.trim(),
      description: _descriptionController.text.trim(),
    );
    if (!mounted) return;
    setState(() => _saving = false);
    if (saved) Navigator.of(context).pop();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final editing = widget.group != null;
    final siteSupervisorTrack = context.read<AttendanceGraceSettingsCubit>().state.siteSupervisorTrack;
    return Padding(
      padding: EdgeInsets.fromLTRB(Spacing.medium, Spacing.medium, Spacing.medium, _sheetBottomPadding(context)),
      child: Form(
        key: _formKey,
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            Align(
              alignment: AlignmentDirectional.centerStart,
              child: Text(
                editing
                    ? (siteSupervisorTrack ? l10n.graceEditGroupTitleSiteSupervisor : l10n.graceEditGroupTitle)
                    : (siteSupervisorTrack ? l10n.graceCreateGroupSiteSupervisor : l10n.graceCreateGroupTitle),
                style: context.textTheme.titleMedium,
              ),
            ),
            const Gap(Spacing.medium),
            CommonTextField(
              controller: _nameController,
              inputFieldLabel: l10n.graceGroupName,
              hintText: l10n.graceGroupNameHint,
              validator: (value) => (value ?? '').trim().isEmpty ? l10n.graceNameRequired : null,
            ),
            const Gap(Spacing.medium),
            CommonTextField(
              controller: _descriptionController,
              inputFieldLabel: l10n.graceDescriptionOptional,
              hintText: l10n.graceGroupDescriptionHint,
              maxLines: 3,
            ),
            const Gap(Spacing.large),
            SizedBox(
              width: double.infinity,
              child: ElevatedButton(onPressed: _saving ? null : _save, child: Text(l10n.save)),
            ),
          ],
        ),
      ),
    );
  }
}

class _GroupMembersSheet extends StatefulWidget {
  const _GroupMembersSheet({required this.group});

  final GuardGroupItem group;

  @override
  State<_GroupMembersSheet> createState() => _GroupMembersSheetState();
}

class _GroupMembersSheetState extends State<_GroupMembersSheet> {
  final _selected = <String>{};
  final _guards = <GraceNamedOption>[];
  final _pinned = <GraceNamedOption>[];
  final _searchController = TextEditingController();
  Map<String, GroupAssignment> _assignments = {};
  bool _loading = true;
  bool _loadingMore = false;
  bool _hasMore = true;
  int _guardRequest = 0;
  bool _saving = false;
  int _page = 0;
  String _search = '';
  Timer? _debounce;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      _loadDetails();
    });
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _searchController.dispose();
    super.dispose();
  }

  Future<void> _loadDetails() async {
    final draft = await context.read<AttendanceGraceSettingsCubit>().loadGroupMembers(widget.group.id);
    if (!mounted) return;
    if (draft == null) {
      Navigator.of(context).pop();
      return;
    }
    setState(() {
      _selected.addAll(draft.selectedIds);
      _pinned.addAll(draft.pinned);
      _assignments = draft.assignments;
      _loading = false;
    });
    await _loadGuards(reset: true);
  }

  Future<void> _loadGuards({required bool reset}) async {
    if (!reset && (_loadingMore || !_hasMore)) return;
    final request = ++_guardRequest;
    setState(() => _loadingMore = true);
    final page = reset ? 1 : _page + 1;
    try {
      final result = await context.read<AttendanceGraceSettingsCubit>().searchPickList(
        scopeType: GraceScope.guard,
        search: _search,
        page: page,
      );
      if (!mounted || request != _guardRequest) return;
      setState(() {
        _page = page;
        _hasMore = result.hasMore;
        if (reset) {
          _guards
            ..clear()
            ..addAll(result.items);
        } else {
          final seen = _guards.map((item) => item.id).toSet();
          _guards.addAll(result.items.where((item) => seen.add(item.id)));
        }
        _loadingMore = false;
      });
    } catch (error) {
      if (!mounted || request != _guardRequest) return;
      setState(() => _loadingMore = false);
      showErrorMessage(context: context, content: graceErrorMessage(error, context.localizations));
    }
  }

  List<GraceNamedOption> get _visible {
    final query = _search.trim().toLowerCase();
    final merged = <String, GraceNamedOption>{};
    for (final guard in [..._pinned, ..._guards]) {
      final haystack = '${guard.name} ${guard.subtitle ?? ''}'.toLowerCase();
      if (query.isEmpty || haystack.contains(query)) merged[guard.id] = guard;
    }
    final items = merged.values.toList();
    items.sort((a, b) {
      final aBlocked = _blocked(a.id);
      final bBlocked = _blocked(b.id);
      if (aBlocked != bBlocked) return aBlocked ? 1 : -1;
      return a.name.toLowerCase().compareTo(b.name.toLowerCase());
    });
    return items;
  }

  bool _blocked(String guardId) {
    final assignment = _assignments[guardId];
    return assignment != null && assignment.groupId.isNotEmpty && assignment.groupId != widget.group.id;
  }

  Future<void> _save() async {
    setState(() => _saving = true);
    final saved = await context.read<AttendanceGraceSettingsCubit>().saveGroupMembers(
      groupId: widget.group.id,
      guardIds: _selected.toList(),
    );
    if (!mounted) return;
    setState(() => _saving = false);
    if (saved) Navigator.of(context).pop();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final height = MediaQuery.sizeOf(context).height * 0.86;
    final keyboard = MediaQuery.viewInsetsOf(context).bottom;
    final guards = _visible;
    return Padding(
      padding: EdgeInsets.only(bottom: keyboard),
      child: SizedBox(
        height: height,
        child: Column(
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(Spacing.medium, Spacing.medium, Spacing.medium, Spacing.small),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(l10n.graceManageMembers(widget.group.name), style: context.textTheme.titleMedium),
                  const Gap(Spacing.xSmall),
                  GraceStatusChip(label: l10n.graceSelectedCount(_selected.length), highlighted: true),
                  const Gap(Spacing.small),
                  Text(
                    context.read<AttendanceGraceSettingsCubit>().state.siteSupervisorTrack
                        ? l10n.graceOneGroupNoteSiteSupervisor
                        : l10n.graceOneGroupNote,
                    style: context.textTheme.bodySmall,
                  ),
                  const Gap(Spacing.small),
                  CommonTextField(
                    controller: _searchController,
                    hintText: context.read<AttendanceGraceSettingsCubit>().state.siteSupervisorTrack
                        ? l10n.graceSearchMembersSiteSupervisor
                        : l10n.graceSearchMembers,
                    prefixIcon: const Icon(Icons.search),
                    onChanged: (value) {
                      _debounce?.cancel();
                      _debounce = Timer(const Duration(milliseconds: 300), () {
                        _search = value;
                        _loadGuards(reset: true);
                      });
                    },
                  ),
                ],
              ),
            ),
            Expanded(
              child: _loading
                  ? const Center(child: LoadingIndicator())
                  : ListView.builder(
                      itemCount: guards.length + 1,
                      itemBuilder: (context, index) {
                        if (index >= guards.length) {
                          if (!_hasMore) return const SizedBox(height: Spacing.medium);
                          return TextButton(
                            onPressed: _loadingMore ? null : () => _loadGuards(reset: false),
                            child: Text(l10n.graceLoadMore),
                          );
                        }
                        final guard = guards[index];
                        final blocked = _blocked(guard.id);
                        final assignment = _assignments[guard.id];
                        return CheckboxListTile(
                          value: _selected.contains(guard.id),
                          onChanged: blocked
                              ? null
                              : (checked) {
                                  setState(() {
                                    if (checked ?? false) {
                                      _selected.add(guard.id);
                                    } else {
                                      _selected.remove(guard.id);
                                    }
                                  });
                                },
                          title: Text(guard.name),
                          subtitle: Text(
                            blocked
                                ? l10n.graceAssignedTo(assignment?.groupName ?? '')
                                : (guard.subtitle ?? ''),
                          ),
                          controlAffinity: ListTileControlAffinity.leading,
                        );
                      },
                    ),
            ),
            Padding(
              padding: EdgeInsets.fromLTRB(
                Spacing.medium,
                Spacing.medium,
                Spacing.medium,
                keyboard > 0 ? Spacing.large : _sheetBottomPadding(context),
              ),
              child: SizedBox(
                width: double.infinity,
                child: ElevatedButton(onPressed: _saving || _loading ? null : _save, child: Text(l10n.save)),
              ),
            ),
          ],
        ),
      ),
    );
  }
}
