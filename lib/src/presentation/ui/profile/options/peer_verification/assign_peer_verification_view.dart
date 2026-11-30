import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/data/model/peer_verification_model.dart';
import 'package:security_saas/src/data/repository/peer_verification_repository.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/peer_verification/logic/assign_peer_verification_cubit.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class AssignPeerVerificationArgs {
  const AssignPeerVerificationArgs({this.reassignId, this.guardId, this.guardName, this.lockGuard = false});

  final String? reassignId;
  final String? guardId;
  final String? guardName;
  final bool lockGuard;

  bool get isReassign => reassignId != null && reassignId!.isNotEmpty;

  bool get isEmployeeLocked => isReassign || lockGuard;
}

class AssignPeerVerificationScreen extends StatelessWidget {
  const AssignPeerVerificationScreen({super.key, this.args});

  final AssignPeerVerificationArgs? args;

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => AssignPeerVerificationCubit(
        repository: RepositoryProvider.of<PeerVerificationRepository>(context),
        loadingHandler: LoadingDialogHandler(context: context),
        reassignId: args?.reassignId,
        lockedGuardId: args?.guardId,
        lockGuard: args?.lockGuard ?? false,
      )..load(),
      child: _AssignView(args: args ?? const AssignPeerVerificationArgs()),
    );
  }
}

class _AssignView extends StatefulWidget {
  const _AssignView({required this.args});

  final AssignPeerVerificationArgs args;

  @override
  State<_AssignView> createState() => _AssignViewState();
}

class _AssignViewState extends State<_AssignView> {
  final _deadlineController = TextEditingController(text: '30');
  final _selected = <String>{};

  @override
  void dispose() {
    _deadlineController.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final l10n = context.localizations;
    final cubit = context.read<AssignPeerVerificationCubit>();
    final minutes = int.tryParse(_deadlineController.text.trim());
    if (minutes == null || minutes < 5 || minutes > 240) {
      showErrorMessage(context: context, content: l10n.peerVerificationDeadlineRange);
      return;
    }
    if (!widget.args.isReassign && ((cubit.state.siteId ?? '').isEmpty || (cubit.state.guardId ?? '').isEmpty)) {
      showErrorMessage(context: context, content: l10n.peerVerificationSelectEmployee);
      return;
    }
    if (_selected.isEmpty) {
      showErrorMessage(context: context, content: l10n.peerVerificationColleaguesRequired);
      return;
    }
    final saved = await cubit.submit(colleagueIds: _selected.toList(), deadlineMinutes: minutes);
    if (!mounted || !saved) return;
    showSuccessMessage(
      context: context,
      content: widget.args.isReassign
          ? l10n.peerVerificationReassignedSuccessfully
          : l10n.peerVerificationAssignedSuccessfully,
    );
    Navigator.of(context).pop(true);
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    return Scaffold(
      appBar: CustomAppBar(
        title: widget.args.isReassign ? l10n.assignPeerVerificationAgain : l10n.assignPeerVerification,
      ),
      body: BlocBuilder<AssignPeerVerificationCubit, AssignPeerVerificationState>(
        builder: (context, state) {
          final cubit = context.read<AssignPeerVerificationCubit>();
          return Column(
            children: [
              Expanded(
                child: ListView(
                  padding: const EdgeInsets.all(Spacing.large),
                  children: [
                    if (widget.args.isEmployeeLocked)
                      _LockedValue(label: l10n.guard, value: widget.args.guardName)
                    else ...[
                      InputFieldDecoration(
                        labelText: l10n.peerVerificationSelectSite,
                        isRequired: true,
                        child: state.loadingSites
                            ? const LoadingIndicator(size: 28)
                            : CustomDropDown<String?>(
                                items: state.sites.map((site) => site.id).toList(),
                                value: state.siteId,
                                enableSearch: true,
                                hintText: l10n.peerVerificationSelectSite,
                                noDataText: l10n.peerVerificationSearchSite,
                                itemModel: (value) =>
                                    state.sites.firstWhere((site) => site.id == value, orElse: () => const PeerPerson()).name ??
                                    '',
                                onChanged: (value) {
                                  if (value == null || value == state.siteId) return;
                                  setState(_selected.clear);
                                  cubit.selectSite(value);
                                },
                              ),
                      ),
                      const Gap(Spacing.medium),
                      InputFieldDecoration(
                        labelText: l10n.peerVerificationSelectEmployee,
                        isRequired: true,
                        child: state.loadingGuards
                            ? const LoadingIndicator(size: 28)
                            : CustomDropDown<String?>(
                                items: state.guards.map((guard) => guard.id).toList(),
                                value: state.guardId,
                                enableSearch: true,
                                hintText: l10n.peerVerificationSelectEmployee,
                                noDataText: l10n.peerVerificationEmployeeNotFound,
                                itemModel: (value) =>
                                    state.guards
                                        .firstWhere((guard) => guard.id == value, orElse: () => const PeerPerson())
                                        .name ??
                                    '',
                                onChanged: (state.siteId == null)
                                    ? null
                                    : (value) {
                                        if (value == null || value == state.guardId) return;
                                        setState(_selected.clear);
                                        cubit.selectGuard(value);
                                      },
                              ),
                      ),
                      if (state.siteId != null && !state.loadingGuards && state.guards.isEmpty) ...[
                        const Gap(Spacing.small),
                        Text(l10n.peerVerificationNoCheckedInEmployees, style: context.textTheme.bodySmall),
                      ],
                    ],
                    const Gap(Spacing.medium),
                    Text(l10n.peerVerificationSelectColleagues, style: context.textTheme.titleSmall),
                    const Gap(Spacing.small),
                    if (state.loadingColleagues)
                      const LoadingIndicator(size: 28)
                    else if ((widget.args.isEmployeeLocked || state.guardId != null) && state.colleagues.isEmpty)
                      Text(
                        (state.colleagueMessage ?? '').trim().isNotEmpty
                            ? state.colleagueMessage!
                            : l10n.peerVerificationNoColleagues,
                        style: context.textTheme.bodySmall,
                      )
                    else
                      ...state.colleagues.map((colleague) {
                        final id = colleague.id ?? '';
                        return CheckboxListTile(
                          contentPadding: EdgeInsets.zero,
                          value: _selected.contains(id),
                          title: Text(colleague.name ?? '—'),
                          onChanged: id.isEmpty
                              ? null
                              : (checked) {
                                  setState(() {
                                    if (checked ?? false) {
                                      if (_selected.length < 20) _selected.add(id);
                                    } else {
                                      _selected.remove(id);
                                    }
                                  });
                                },
                        );
                      }),
                    const Gap(Spacing.medium),
                    InputFieldDecoration(
                      labelText: l10n.peerVerificationDeadlineMinutes,
                      isRequired: true,
                      child: CommonTextField(
                        controller: _deadlineController,
                        keyboardType: TextInputType.number,
                        inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                        hintText: '30',
                      ),
                    ),
                    const Gap(Spacing.xSmall),
                    Text(
                      l10n.peerVerificationDeadlineRange,
                      style: context.textTheme.bodySmall?.copyWith(color: context.colorScheme.onSurface.applyOpacity(0.6)),
                    ),
                  ],
                ),
              ),
              BottomButtonView(
                child: ElevatedButton(
                  style: ElevatedButtonPrimaryStyle(context),
                  onPressed: _submit,
                  child: Text(widget.args.isReassign ? l10n.assignPeerVerificationAgain : l10n.assign),
                ),
              ),
            ],
          );
        },
      ),
    );
  }
}

class _LockedValue extends StatelessWidget {
  const _LockedValue({required this.label, required this.value});

  final String label;
  final String? value;

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(label, style: context.textTheme.labelSmall?.copyWith(color: context.colorScheme.onSurface.applyOpacity(0.55))),
        const Gap(Spacing.xSmall),
        Text(value?.trim().isNotEmpty == true ? value! : '—', style: context.textTheme.bodyLarge),
      ],
    );
  }
}
