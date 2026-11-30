import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/create_site_list/add_site/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/options/instruction/company/add_instruction/logic/add_instruction_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/instruction/company/add_instruction/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';
import 'logic/add_instruction_state.dart';

class AddInstructionView extends StatelessWidget {
  final AddInstructionArgs? args;

  const AddInstructionView({super.key, required this.args});

  Future<void> _onAddInstruction(BuildContext context, AddInstructionState state) async {
    if (state.status case ProgressStatusSuccess<bool>()) {
      args?.moduleType == InstructionActionType.add.value
          ? showSuccessMessage(context: context, content: AppLocalizations.of(context).instructionCreatedSuccessfully)
          : showSuccessMessage(context: context, content: AppLocalizations.of(context).instructionUpdatedSuccessfully);
      if (context.mounted) context.pop(true);
    }
  }

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => AddInstructionCubit(
        args: args,
        companyRepository: RepositoryProvider.of(context),
        instructionRepository: RepositoryProvider.of(context),
        userRepository: RepositoryProvider.of(context),
        loadingHandler: LoadingDialogHandler(context: context),
      ),
      child: BlocListener<AddInstructionCubit, AddInstructionState>(
        listenWhen: (previous, current) => previous.status != current.status,
        listener: _onAddInstruction,
        child: const _AddInstructionView(),
      ),
    );
  }
}

class _AddInstructionView extends StatefulWidget {
  const _AddInstructionView();

  @override
  State<_AddInstructionView> createState() => _AddInstructionViewState();
}

class _AddInstructionViewState extends State<_AddInstructionView> {
  List<String> _missingPrerequisiteItems(AddInstructionState state, AppLocalizations l10n) {
    final items = <String>[];

    if (!state.hasActiveSite) {
      items.add(l10n.guardPrerequisiteAddSite);
    } else if (state.hasInactiveAssignedSite) {
      items.add(l10n.guardPrerequisiteInactiveSite);
    }

    return items;
  }

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      context.read<AddInstructionCubit>().getSitesList();
    });
  }

  @override
  Widget build(BuildContext context) {
    final state = context.read<AddInstructionCubit>().state;
    final localizations = context.localizations;
    final isAddMode = state.args?.moduleType == InstructionActionType.add.value;

    return PermissionGuard(
      permissionKey: isAddMode ? RolePermissionEnum.instructionAdd.key : RolePermissionEnum.instructionUpdate.key,
      title: isAddMode ? localizations.addInstruction : localizations.editInstruction,
      child: Scaffold(
        bottomNavigationBar: BlocBuilder<AddInstructionCubit, AddInstructionState>(
        builder: (context, state) {
          final canSubmit = state.isValid && state.selectSite != null && !state.hasMissingPrerequisites;
          return BottomButtonView(
            child: ElevatedButton(
              style: ElevatedButtonPrimaryStyle(context),
              onPressed: !canSubmit
                  ? null
                  : () {
                      if (state.args?.moduleType == InstructionActionType.add.value) {
                        context.read<AddInstructionCubit>().onAddInstruction();
                      } else {
                        context.read<AddInstructionCubit>().onUpdateInstruction();
                      }
                    },
              child: Text(
                state.args?.moduleType == AddSiteType.add.value ? localizations.create : localizations.update,
                style: TextStyle(color: context.colorScheme.onPrimary),
              ),
            ),
          );
        },
      ),
      appBar: CustomAppBar(
        title: state.args?.moduleType == AddSiteType.add.value
            ? localizations.addInstruction
            : localizations.editInstruction,
      ),
      body: SingleChildScrollView(
        padding: PaddingValue.large,
        child: BlocBuilder<AddInstructionCubit, AddInstructionState>(
          buildWhen: (prev, curr) => prev.sitesLoaded != curr.sitesLoaded || prev.sitesList != curr.sitesList,
          builder: (context, state) {
            final isAddMode = state.args?.moduleType == InstructionActionType.add.value;
            final missingItems = state.sitesLoaded && state.hasMissingPrerequisites
                ? _missingPrerequisiteItems(state, localizations)
                : <String>[];

            return Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (missingItems.isNotEmpty) ...[
                  _InstructionPrerequisiteBanner(missingItems: missingItems, isAddMode: isAddMode),
                  const Gap(Spacing.medium),
                ],
                AddInstructionForm(title: state.title.value, description: state.description.value),
              ],
            );
          },
        ),
      ),
    ),
  );
}
}

class _InstructionPrerequisiteBanner extends StatelessWidget {
  const _InstructionPrerequisiteBanner({required this.missingItems, required this.isAddMode});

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
                      isAddMode ? l10n.instructionPrerequisiteBannerIntro : l10n.instructionPrerequisiteBannerIntroEdit,
                      style: bodyStyle,
                    ),
                    const Gap(Spacing.small),
                    ...missingItems.map(
                      (item) =>
                          _InstructionPrerequisiteBulletItem(text: item, style: bodyStyle, bulletColor: errorColor),
                    ),
                    const Gap(Spacing.small),
                    Text(
                      isAddMode ? l10n.instructionPrerequisiteBannerFooter : l10n.instructionPrerequisiteBannerFooterEdit,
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

class _InstructionPrerequisiteBulletItem extends StatelessWidget {
  const _InstructionPrerequisiteBulletItem({required this.text, required this.style, required this.bulletColor});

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
