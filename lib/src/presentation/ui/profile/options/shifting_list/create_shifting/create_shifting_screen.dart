import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';
import 'logic/create_shifting_bloc.dart';
import 'logic/create_shifting_event.dart';
import 'logic/create_shifting_state.dart';

enum TimeType { from, to }

enum CreateShiftingType { create, edit }

enum ShiftingDropdownType { duty, site }

class CreateShiftingArgs {
  final String? selectShiftingType;
  final String? siteId;
  final String? fromTime;
  final String? toTime;
  final String? createShiftingType;
  final String? shiftingId;

  const CreateShiftingArgs({
    this.selectShiftingType,
    this.fromTime,
    this.toTime,
    this.createShiftingType,
    this.siteId,
    this.shiftingId,
  });

  Map<String, dynamic> toMap() {
    return {
      'selectShiftingType': selectShiftingType,
      'shiftingId': shiftingId,
      'fromTime': fromTime,
      'toTime': toTime,
      'siteId': siteId,
      'createShiftingType': createShiftingType,
    };
  }

  factory CreateShiftingArgs.fromMap(Map<String, dynamic> map) {
    return CreateShiftingArgs(
      selectShiftingType: map['selectShiftingType'] as String?,
      fromTime: map['fromTime'] as String?,
      toTime: map['toTime'] as String?,
      siteId: map['siteId'] as String?,
      shiftingId: map['shiftingId'] as String?,
      createShiftingType: map['createShiftingType'] as String?,
    );
  }
}

class CreateShiftingScreen extends StatelessWidget {
  final CreateShiftingArgs? args;

  const CreateShiftingScreen({super.key, this.args});

  void _onStatusChanged(BuildContext context, CreateShiftingState state) {
    if (state.status case ProgressStatusSuccess<bool>()) {
      showSuccessMessage(
        context: context,
        content: state.createShiftingType == CreateShiftingType.create
            ? AppLocalizations.of(context).shiftingCreatedSuccessfully
            : AppLocalizations.of(context).shiftingUpdateSuccessfully,
      );
      if (context.mounted) context.pop(true);
    }
  }

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) {
        return CreateShiftingBloc(
            args: args,
            companyRepository: RepositoryProvider.of(context),
            shiftingRepository: RepositoryProvider.of(context),
            userRepository: RepositoryProvider.of(context),
            loadingHandler: LoadingDialogHandler(context: context),
          )
          ..add(GetSitesList(siteId: args?.siteId))
          ..add(
            SetCreateShiftingList(
              shiftName: ShiftingTypeEnum.values
                  .firstWhereOrNull((element) => element.title.toLowerCase() == args?.selectShiftingType)
                  ?.getLocalizedValue(),
            ),
          );
      },
      child: BlocListener<CreateShiftingBloc, CreateShiftingState>(
        listenWhen: (prev, curr) => prev.status != curr.status,
        listener: _onStatusChanged,
        child: const _CreateShiftingScreen(),
      ),
    );
  }
}

class _CreateShiftingScreen extends StatelessWidget {
  const _CreateShiftingScreen();

  List<String> _missingPrerequisiteItems(CreateShiftingState state, AppLocalizations l10n) {
    final items = <String>[];

    if (!state.hasActiveSite) {
      items.add(l10n.guardPrerequisiteAddSite);
    } else if (state.hasInactiveAssignedSite) {
      items.add(l10n.guardPrerequisiteInactiveSite);
    }

    return items;
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final state = context.read<CreateShiftingBloc>().state;
    final isCreate = state.createShiftingType == CreateShiftingType.create;

    return PermissionGuard(
      permissionKey: isCreate ? RolePermissionEnum.shiftingAdd.key : RolePermissionEnum.shiftingUpdate.key,
      title: isCreate ? l10n.addShifting : l10n.editShifting,
      child: Scaffold(
        appBar: CustomAppBar(
          title: isCreate ? l10n.addShifting : l10n.editShifting,
        ),
      bottomNavigationBar: BlocBuilder<CreateShiftingBloc, CreateShiftingState>(
        builder: (context, state) {
          final isFormValid =
              state.selectShiftingType != null &&
              state.selectSite != null &&
              !state.fromTime.isNullOrEmpty &&
              !state.toTime.isNullOrEmpty;
          final canSubmit = isFormValid && !state.hasMissingPrerequisites;
          return BottomButtonView(
            child: ElevatedButton(
              style: ElevatedButtonPrimaryStyle(context),
              onPressed: !canSubmit
                  ? null
                  : () {
                      if (state.createShiftingType == CreateShiftingType.create) {
                        context.read<CreateShiftingBloc>().add(CreateShift(type: CreateShiftingType.create));
                      } else {
                        context.read<CreateShiftingBloc>().add(CreateShift(type: CreateShiftingType.edit));
                      }
                    },
              child: Text(
                state.createShiftingType == CreateShiftingType.create ? l10n.create : l10n.update,
                style: TextStyle(color: context.colorScheme.onPrimary),
              ),
            ),
          );
        },
      ),
      body: BlocBuilder<CreateShiftingBloc, CreateShiftingState>(
        buildWhen: (prev, curr) =>
            prev.sitesLoaded != curr.sitesLoaded ||
            prev.sitesList != curr.sitesList ||
            prev.fromTime != curr.fromTime ||
            prev.toTime != curr.toTime,
        builder: (context, state) {
          final isAddMode = state.createShiftingType == CreateShiftingType.create;
          final missingItems = state.sitesLoaded && state.hasMissingPrerequisites
              ? _missingPrerequisiteItems(state, l10n)
              : <String>[];

          return Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              if (missingItems.isNotEmpty) ...[
                Padding(
                  padding: const EdgeInsets.fromLTRB(Spacing.large, Spacing.large, Spacing.large, 0),
                  child: _ShiftingPrerequisiteBanner(missingItems: missingItems, isAddMode: isAddMode),
                ),
                const Gap(Spacing.medium),
              ],
              Expanded(
                child: CreateShiftingForm(toTime: state.toTime, fromTime: state.fromTime),
              ),
            ],
          );
        },
      ),
    ),
  );
}
}

class _ShiftingPrerequisiteBanner extends StatelessWidget {
  const _ShiftingPrerequisiteBanner({required this.missingItems, required this.isAddMode});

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
                      isAddMode ? l10n.shiftingPrerequisiteBannerIntro : l10n.shiftingPrerequisiteBannerIntroEdit,
                      style: bodyStyle,
                    ),
                    const Gap(Spacing.small),
                    ...missingItems.map(
                      (item) => _ShiftingPrerequisiteBulletItem(text: item, style: bodyStyle, bulletColor: errorColor),
                    ),
                    const Gap(Spacing.small),
                    Text(
                      isAddMode ? l10n.shiftingPrerequisiteBannerFooter : l10n.shiftingPrerequisiteBannerFooterEdit,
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

class _ShiftingPrerequisiteBulletItem extends StatelessWidget {
  const _ShiftingPrerequisiteBulletItem({required this.text, required this.style, required this.bulletColor});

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
