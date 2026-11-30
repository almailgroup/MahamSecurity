import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/services/network/response/guard_response_data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/add_guard/guard_entry/logic/guard_entry_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/add_guard/guard_entry/logic/guard_entry_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/add_guard/guard_entry/widgets/guard_entry_form.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class GuardEntryScreen extends StatelessWidget {
  final GuardResponseData? args;

  const GuardEntryScreen({super.key, this.args});

  void _onStatusChanged(BuildContext context, GuardEntryState state) {
    if (state.loadingStatus case ProgressStatusSuccess<bool>()) {
      if (args?.moduleType == FormActionType.add.value) {
        showSuccessMessage(context: context, content: context.localizations.employeeCreatedSuccessfully);
      } else {
        showSuccessMessage(context: context, content: context.localizations.employeeUpdatedSuccessfully);
      }
      if (context.mounted) {
        context.pop(true);
      }
    } else if (state.loadingStatus case ProgressStatusFailed<bool>(:final error)) {
      if (error is String) {
        showErrorMessage(context: context, content: error);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => GuardEntryCubit(
        args: args,
        userRepository: RepositoryProvider.of(context),
        guardRepository: RepositoryProvider.of(context),
        commonRepository: RepositoryProvider.of(context),
        amazonRepository: RepositoryProvider.of(context),
        companyRepository: RepositoryProvider.of(context),
        settingRepository: RepositoryProvider.of(context),
        loadingHandler: LoadingDialogHandler(context: context),
      ),
      child: BlocListener<GuardEntryCubit, GuardEntryState>(
        listenWhen: (prev, curr) => prev.loadingStatus != curr.loadingStatus,
        listener: _onStatusChanged,
        child: const _GuardEntryView(),
      ),
    );
  }
}

class _GuardEntryView extends StatefulWidget {
  const _GuardEntryView();

  @override
  State<_GuardEntryView> createState() => _GuardEntryViewState();
}

class _GuardEntryViewState extends State<_GuardEntryView> {
  bool _prerequisitesLoaded = false;

  Future<void> _loadInitialPageData() async {
    final cubit = context.read<GuardEntryCubit>();
    await cubit.getCountryList();
    if (cubit.args?.moduleType == FormActionType.edit.value) {
      await cubit.getGuardData();
    }
    await cubit.getGuardTypeData();
    await cubit.getSiteList();
    await cubit.getLeavePolicies();
    await cubit.loadAssetReturnDefault();

    if (!mounted) return;

    setState(() => _prerequisitesLoaded = true);

  }

  Future<void> _refreshPageData() async {
    await context.read<GuardEntryCubit>().refreshPageData();
    if (mounted) {
      setState(() => _prerequisitesLoaded = true);
    }
  }

  @override
  void initState() {
    WidgetsBinding.instance.addPostFrameCallback((_) => _loadInitialPageData());
    super.initState();
  }

  List<String> _missingPrerequisiteItems(GuardEntryState state, AppLocalizations l10n) {
    final isAddMode = state.args?.moduleType == FormActionType.add.value;
    final items = <String>[];

    if (isAddMode) {
      if (state.guardTypeList.isEmpty) {
        items.add(l10n.guardPrerequisiteAddEmployeeType);
      }
      if (state.leavePolicyList.isEmpty) {
        items.add(l10n.guardPrerequisiteAddLeavePolicy);
      }
    }

    if (!state.hasActiveSite) {
      items.add(l10n.guardPrerequisiteAddSite);
    } else if (state.hasInactiveAssignedSite) {
      items.add(l10n.guardPrerequisiteInactiveSite);
    }

    return items;
  }

  @override
  Widget build(BuildContext context) {
    final state = context.read<GuardEntryCubit>().state;
    final localizations = context.localizations;
    final mediaQueryPadding = context.mediaQueryPadding;
    final isAddMode = state.args?.moduleType == FormActionType.add.value;

    return PermissionGuard(
      permissionKey: isAddMode ? RolePermissionEnum.employeeAdd.key : RolePermissionEnum.employeeUpdate.key,
      title: isAddMode ? localizations.addEmployee : localizations.editEmployee,
      child: Scaffold(
      bottomNavigationBar: BottomButtonView(
        child: BlocBuilder<GuardEntryCubit, GuardEntryState>(
          builder: (context, state) {
            final canSubmit = state.isValid && !state.hasMissingPrerequisites;
            return ElevatedButton(
              style: ElevatedButtonPrimaryStyle(context),
              onPressed: canSubmit
                  ? () async {
                      if (state.args?.moduleType == FormActionType.add.value) {
                        await context.read<GuardEntryCubit>().submitEntry(context);
                      } else {
                        await context.read<GuardEntryCubit>().onUpdateGuard(context);
                      }
                    }
                  : null,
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
            ? localizations.addEmployee
            : localizations.editEmployee,
      ),
      body: RefreshIndicator(
        displacement: mediaQueryPadding.top + Spacing.small,
        onRefresh: _refreshPageData,
        child: CustomScrollView(
          physics: const AlwaysScrollableScrollPhysics(),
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
                        child: BlocBuilder<GuardEntryCubit, GuardEntryState>(
                          buildWhen: (prev, curr) =>
                              prev.guardDataStatus != curr.guardDataStatus ||
                              prev.guardTypeList != curr.guardTypeList ||
                              prev.siteList != curr.siteList ||
                              prev.leavePolicyList != curr.leavePolicyList ||
                              prev.siteId != curr.siteId,
                          builder: (context, state) {
                            final isAddMode = state.args?.moduleType == FormActionType.add.value;
                            final missingItems = _prerequisitesLoaded && state.hasMissingPrerequisites
                                ? _missingPrerequisiteItems(state, localizations)
                                : <String>[];

                            return Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                if (missingItems.isNotEmpty) ...[
                                  _GuardPrerequisiteBanner(missingItems: missingItems, isAddMode: isAddMode),
                                  const Gap(Spacing.medium),
                                ],
                                Form(
                                  key: ValueKey(state.args?.name ?? 'new'),
                                  child: GuardEntryForm(args: state.args ?? GuardResponseData()),
                                ),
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
    ),
  );
}
}

class _GuardPrerequisiteBanner extends StatelessWidget {
  const _GuardPrerequisiteBanner({required this.missingItems, required this.isAddMode});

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
                      isAddMode ? l10n.guardPrerequisiteBannerIntro : l10n.guardPrerequisiteBannerIntroEdit,
                      style: bodyStyle,
                    ),
                    const Gap(Spacing.small),
                    ...missingItems.map(
                      (item) => _GuardPrerequisiteBulletItem(text: item, style: bodyStyle, bulletColor: errorColor),
                    ),
                    const Gap(Spacing.small),
                    Text(
                      isAddMode ? l10n.guardPrerequisiteBannerFooter : l10n.guardPrerequisiteBannerFooterEdit,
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

class _GuardPrerequisiteBulletItem extends StatelessWidget {
  const _GuardPrerequisiteBulletItem({required this.text, required this.style, required this.bulletColor});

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
