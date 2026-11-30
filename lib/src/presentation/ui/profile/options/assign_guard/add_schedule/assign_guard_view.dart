import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/repository/site_supervisor_repository.dart';
import 'package:security_saas/src/data/services/network/response/schedule_response.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/assign_guard/add_schedule/logic/assign_guard_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/assign_guard/add_schedule/logic/assign_guard_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/assign_guard/add_schedule/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class AssignGuardView extends StatelessWidget {
  final ScheduleResponseData? args;

  const AssignGuardView({super.key, this.args});

  void _onStatusChanged(BuildContext context, AssignGuardState state) {
    if (state.status case ProgressStatusSuccess<bool>()) {
      if (args?.moduleType == FormActionType.add.value) {
        showSuccessMessage(context: context, content: context.localizations.scheduleCreatedSuccessfully);
      } else {
        showSuccessMessage(context: context, content: context.localizations.scheduleUpdatedSuccessfully);
      }
      if (context.mounted) {
        context.pop(true);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => AssignGuardCubit(
        args: args,
        guardRepository: RepositoryProvider.of(context),
        companyRepository: RepositoryProvider.of(context),
        shiftingRepository: RepositoryProvider.of(context),
        instructionRepository: RepositoryProvider.of(context),
        siteSupervisorRepository: RepositoryProvider.of<SiteSupervisorRepository>(context),
        commonRepository: RepositoryProvider.of(context),
        loadingHandler: LoadingDialogHandler(context: context),
      ),
      child: BlocListener<AssignGuardCubit, AssignGuardState>(
        listenWhen: (prev, curr) => prev.status != curr.status,
        listener: _onStatusChanged,
        child: const _AssignGuardView(),
      ),
    );
  }
}

class _AssignGuardView extends StatefulWidget {
  const _AssignGuardView();

  @override
  State<_AssignGuardView> createState() => _AssignGuardViewState();
}

class _AssignGuardViewState extends State<_AssignGuardView> {
  List<String> _missingPrerequisiteItems(AssignGuardState state, AppLocalizations l10n) {
    final items = <String>[];

    if (!state.hasActiveAssignees) {
      items.add(
        state.isSiteSupervisorAssignee
            ? l10n.assignGuardPrerequisiteAddSiteSupervisor
            : l10n.assignGuardPrerequisiteAddEmployee,
      );
    }

    if (!state.hasActiveSite) {
      items.add(l10n.guardPrerequisiteAddSite);
    } else if (state.hasInactiveAssignedSite) {
      items.add(l10n.guardPrerequisiteInactiveSite);
    }

    if (state.hasMissingShiftsForSelectedSite) {
      items.add(l10n.assignGuardPrerequisiteAddShift);
    }

    return items;
  }

  @override
  void initState() {
    final cubit = context.read<AssignGuardCubit>();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      cubit.getGuardList();
      cubit.getSiteSupervisorList();
      cubit.getSiteList();
    });
    super.initState();
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    final state = context.read<AssignGuardCubit>().state;
    final isAddMode = state.args?.moduleType == FormActionType.add.value;

    return PermissionGuard(
      permissionKey: isAddMode ? RolePermissionEnum.schedulingAdd.key : RolePermissionEnum.schedulingUpdate.key,
      title: isAddMode ? localizations.addSchedule : localizations.updateSchedule,
      child: Scaffold(
        bottomNavigationBar: BottomButtonView(
        child: BlocBuilder<AssignGuardCubit, AssignGuardState>(
          builder: (context, state) {
            final canSubmit = state.isValid && !state.hasMissingPrerequisites;
            return ElevatedButton(
              style: ElevatedButtonPrimaryStyle(context),
              onPressed: !canSubmit
                  ? null
                  : () async {
                      if (state.args?.moduleType == FormActionType.add.value) {
                        await context.read<AssignGuardCubit>().addSchedule();
                      } else {
                        await context.read<AssignGuardCubit>().updateSchedule();
                      }
                    },
              child: Text(
                state.args?.moduleType == FormActionType.add.value ? localizations.create : localizations.update,
                style: TextStyle(color: context.colorScheme.onPrimary),
              ),
            );
          },
        ),
      ),
      appBar: CustomAppBar(
        title: state.args?.moduleType == FormActionType.add.value
            ? localizations.addSchedule
            : localizations.updateSchedule,
      ),

      body: CustomScrollView(
        slivers: [
          SliverSafeArea(
            minimum: const EdgeInsets.all(Spacing.large),
            sliver: SliverToBoxAdapter(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Center(
                    child: ConstrainedBox(
                      constraints: LayoutConstraints.forms,
                      child: BlocBuilder<AssignGuardCubit, AssignGuardState>(
                        buildWhen: (prev, curr) =>
                            prev.guardListLoaded != curr.guardListLoaded ||
                            prev.siteListLoaded != curr.siteListLoaded ||
                            prev.shiftListLoaded != curr.shiftListLoaded ||
                            prev.guardList != curr.guardList ||
                            prev.siteList != curr.siteList ||
                            prev.shiftList != curr.shiftList ||
                            prev.site != curr.site,
                        builder: (context, state) {
                          final isAddMode = state.args?.moduleType == FormActionType.add.value;
                          final missingItems = state.prerequisitesLoaded && state.hasMissingPrerequisites
                              ? _missingPrerequisiteItems(state, localizations)
                              : <String>[];

                          return Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              if (missingItems.isNotEmpty) ...[
                                _AssignGuardPrerequisiteBanner(missingItems: missingItems, isAddMode: isAddMode),
                                const Gap(Spacing.medium),
                              ],
                              Form(child: AssignGuardForm(args: state.args ?? const ScheduleResponseData())),
                            ],
                          );
                        },
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    ),
  );
}
}

class _AssignGuardPrerequisiteBanner extends StatelessWidget {
  const _AssignGuardPrerequisiteBanner({required this.missingItems, required this.isAddMode});

  final List<String> missingItems;
  final bool isAddMode;

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final colorScheme = context.colorScheme;
    final errorColor = colorScheme.error;
    final bodyStyle = context.textTheme.bodyMedium?.copyWith(color: colorScheme.onSurface);
    final titleStyle = context.textTheme.bodyMedium?.copyWith(color: errorColor, fontWeight: FontWeight.w700);

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(Spacing.normal),
      decoration: BoxDecoration(
        color: colorScheme.errorContainer.withValues(alpha: 0.1),
        borderRadius: ShapeBorderRadius.medium,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        spacing: Spacing.small,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Icon(Icons.warning_amber_rounded, color: errorColor, size: 28),
              const Gap(Spacing.xSmall),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(l10n.guardPrerequisiteBannerTitle, style: titleStyle),
                    const Gap(Spacing.small),
                    Text(
                      isAddMode ? l10n.assignGuardPrerequisiteBannerIntro : l10n.assignGuardPrerequisiteBannerIntroEdit,
                      style: bodyStyle,
                    ),
                    const Gap(Spacing.small),
                    ...missingItems.map(
                      (item) => _AssignGuardPrerequisiteBulletItem(text: item, style: bodyStyle, bulletColor: errorColor),
                    ),
                    const Gap(Spacing.small),
                    Text(
                      isAddMode ? l10n.assignGuardPrerequisiteBannerFooter : l10n.assignGuardPrerequisiteBannerFooterEdit,
                      style: bodyStyle,
                    ),
                  ],
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _AssignGuardPrerequisiteBulletItem extends StatelessWidget {
  const _AssignGuardPrerequisiteBulletItem({required this.text, required this.style, required this.bulletColor});

  final String text;
  final TextStyle? style;
  final Color bulletColor;

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(left: Spacing.xSmall),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Padding(
            padding: const EdgeInsets.only(top: 7),
            child: Container(
              width: 6,
              height: 6,
              decoration: BoxDecoration(color: bulletColor, shape: BoxShape.circle),
            ),
          ),
          const Gap(Spacing.small),
          Expanded(child: Text(text, style: style)),
        ],
      ),
    );
  }
}
