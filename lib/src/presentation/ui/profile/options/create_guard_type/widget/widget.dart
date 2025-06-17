import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/create_guard_type/logic/create_guard_type_bloc.dart';
import 'package:security_saas/src/utils/enum.dart';

class GuardTypeItemShimmer extends StatelessWidget {
  const GuardTypeItemShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: const CommonCard(
          child: Column(
            children: [
              Padding(
                padding: EdgeInsets.all(Spacing.normal),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.center,
                  children: [
                    Expanded(
                      child: Row(children: [IconShimmer(size: 40), Gap(Spacing.normal), TextShimmer(width: 100)]),
                    ),
                    TextShimmer(width: 70),
                  ],
                ),
              ),
              CommonDivider(paddingSize: Spacing.none),
              Row(
                children: [
                  Expanded(child: Center(child: TextShimmer(width: 50))),
                  SizedBox(height: 48, child: VerticalDivider(color: AppColors.dividerColor)),
                  Expanded(child: Center(child: TextShimmer(width: 50))),
                  SizedBox(height: 48, child: VerticalDivider(color: AppColors.dividerColor)),
                  Expanded(child: Center(child: TextShimmer(width: 50))),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class SliverGuardTypeList extends StatelessWidget {
  const SliverGuardTypeList({super.key, required this.itemCount, required this.itemBuilder});

  final int itemCount;
  final NullableIndexedWidgetBuilder itemBuilder;

  @override
  Widget build(BuildContext context) {
    return SliverSafeArea(
      top: false,
      bottom: false,
      sliver: SliverList.separated(
        itemCount: itemCount,
        itemBuilder: itemBuilder,
        separatorBuilder: (context, index) => const Gap(Spacing.large),
      ),
    );
  }
}

class GuardTypeView extends StatelessWidget {
  const GuardTypeView({
    super.key,
    required this.data,
    required this.onTapEdit,
    required this.onTapDelete,
    required this.onTapActiveInactive,
    required this.isActiveBool,
    required this.textTheme,
    required this.colorScheme,
    required this.l10n,
  });

  final GuardType data;
  final VoidCallback onTapEdit;
  final VoidCallback onTapActiveInactive;
  final VoidCallback onTapDelete;
  final bool isActiveBool;

  final TextTheme textTheme;
  final ColorScheme colorScheme;
  final AppLocalizations l10n;

  @override
  Widget build(BuildContext context) {
    final localizations=context.localizations;
    return ConstrainedBox(
      constraints: LayoutConstraints.medium,
      child: Padding(
        padding: const EdgeInsetsDirectional.symmetric(horizontal: Spacing.large),
        child: CommonCard(
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsetsDirectional.only(
                  start: Spacing.normal,
                  end: Spacing.normal,
                  top: Spacing.normal,
                  bottom: Spacing.normal,
                ),
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.center,
                  children: [
                    CircleAvatar(
                      radius: 20,
                      backgroundColor: colorScheme.primary,
                      child: SvgImageFromAsset.square(SvgIcons.icnGuardType, size: 24, color: colorScheme.surface),
                    ),
                    const SizedBox(width: Spacing.normal),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.center,
                        children: [
                          Row(
                            children: [
                              Expanded(
                                child: Text(
                                  data.title ?? '',
                                  style: context.textTheme.titleLarge?.copyWith(fontWeight: FontWeight.w500),
                                ),
                              ),
                              const Gap(Spacing.xSmall),
                              Row(
                                mainAxisAlignment: MainAxisAlignment.start,
                                children: [
                                  Container(
                                    height: 8,
                                    width: 8,
                                    decoration: BoxDecoration(
                                      shape: BoxShape.circle,
                                      color:
                                          data.isActive == ActiveStatus.active.value
                                              ? StatusColor.of(context).success
                                              : context.colorScheme.error,
                                    ),
                                  ),
                                  const Gap(Spacing.xSmall),
                                  Text(
                                    data.isActive == ActiveStatus.active.value
                                        ? (ActiveStatus.active.title)
                                        : (ActiveStatus.inactive.title),
                                    style: context.textTheme.bodyMedium?.copyWith(
                                      color:
                                          data.isActive == ActiveStatus.active.value
                                              ? StatusColor.of(context).success.applyOpacity(0.6)
                                              : context.colorScheme.error.applyOpacity(0.6),
                                    ),
                                  ),
                                ],
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
              ),
              const CommonDivider(paddingSize: Spacing.none),
              Row(
                children: [
                  Expanded(
                    child: TextButton(
                      style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
                      onPressed: onTapActiveInactive,
                      child: Text(
                        data.isActive == ActiveStatus.active.value
                            ? (ActiveStatus.inactive.title)
                            : (ActiveStatus.active.title),
                        style: context.textTheme.bodyMedium?.copyWith(
                          color: data.isActive == 1 ? context.colorScheme.error : StatusColor.of(context).success,
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(height: 48, child: VerticalDivider(color: AppColors.dividerColor)),
                  Expanded(
                    child: TextButton(
                      style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
                      onPressed: onTapEdit,
                      child: Text(
                        localizations.edit,
                        style: context.textTheme.bodyMedium?.copyWith(color: colorScheme.primary),
                      ),
                    ),
                  ),
                  const SizedBox(height: 48, child: VerticalDivider(color: AppColors.dividerColor)),
                  Expanded(
                    child: TextButton(
                      style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
                      onPressed:
                          data.isActive == ActiveStatus.active.value
                              ? () {
                                if (!isActiveBool) {
                                  showErrorMessage(context: context, content: l10n.pleaseActiveGuardTypeToDelete);
                                  context.pop();
                                  return;
                                }
                                onDeleteGuardType(l10n: l10n, context: context, onTap: onTapDelete);
                              }
                              : () {
                                showErrorMessage(
                                  context: context,
                                  content: localizations.pleaseActiveSiteToDelete,
                                );
                              },
                      child: Text(
                        localizations.delete,
                        style: context.textTheme.bodyMedium?.copyWith(color: colorScheme.error),
                      ),
                    ),
                  ),
                ],
              ),
            ],
          ),
        ),
      ),
    );
  }
}

Future<void> onDeleteGuardType({
  required VoidCallback onTap,
  required BuildContext context,
  required AppLocalizations l10n,
}) async {
  await showDialog<void>(
    context: context,
    builder: (context) {
      return CustomAlertDialog(
        icon: LottieBuilder.asset(LottieFiles.delete, fit: BoxFit.cover),
        title: l10n.delete,
        description: l10n.deleteDesc,
        action: Row(
          spacing: Spacing.small,
          children: [
            Flexible(
              child: ElevatedButton(
                onPressed: () {
                  context.pop();
                },
                style: ElevatedButtonSecondaryStyle(context),
                child: Text(l10n.cancel),
              ),
            ),
            Flexible(
              child: ElevatedButton(
                onPressed: onTap,
                style: ElevatedButtonPrimaryStyle(context),
                child: Text(l10n.delete),
              ),
            ),
          ],
        ),
      );
    },
  );
}

Future<void> onActiveInActiveGuardType({
  required BuildContext context,
  required VoidCallback onTap,
  required bool isActive,
  required AppLocalizations l10n,
}) async {
  await showDialog<void>(
    context: context,
    builder: (context) {
      return CustomAlertDialog(
        title: isActive ? l10n.inactiveGuardTypeTitle : l10n.activeGuardTypeTitle,
        description: isActive ? l10n.areYouSureWantToInactiveGuardTypeDesc : l10n.areYouSureWantToActiveGuardTypeDesc,
        action: Row(
          spacing: Spacing.small,
          children: [
            Flexible(
              child: ElevatedButton(
                onPressed: () => context.pop(),
                style: ElevatedButtonSecondaryStyle(context),
                child: Text(l10n.cancel),
              ),
            ),
            Flexible(
              child: ElevatedButton(
                onPressed: onTap,
                style: ElevatedButtonPrimaryStyle(context),
                child: Text(isActive ? l10n.inActive : l10n.active),
              ),
            ),
          ],
        ),
      );
    },
  );
}

class GuardTypeShimmer extends StatelessWidget {
  const GuardTypeShimmer({super.key});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: const Padding(
          padding: EdgeInsets.symmetric(horizontal: Spacing.large, vertical: Spacing.small),
          child: CommonCard(
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Padding(
                  padding: EdgeInsets.all(Spacing.medium),
                  child: Row(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      IconShimmer(),
                      Gap(Spacing.normal),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [TextShimmer(width: 120), TextShimmer(width: 90)],
                        ),
                      ),
                      TextShimmer(width: 30, style: TextStyle(fontSize: 30)),
                      Gap(Spacing.small),
                      TextShimmer(width: 60, style: TextStyle(fontSize: 30)),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

/// create or update guard type dialog
Future<bool> createOrUpdateGuardTypeDialog({required BuildContext context, GuardType? existingType, int? index}) async {
  final l10n = context.localizations;
  final typeTextController = TextEditingController(text: existingType?.title ?? '');

  final result = await showDialog<bool>(
    context: context,
    builder: (_) {
      final isEdit = existingType != null;

      return CustomAlertDialog(
        title: isEdit ? l10n.updateGuardType : l10n.createGuardType,
        descriptionWidget: Padding(
          padding: EdgeInsets.only(top: Spacing.small + 2.0),
          child: Column(
            spacing: Spacing.small,
            mainAxisSize: MainAxisSize.min,
            children: [
              CommonTextField(
                controller: typeTextController,
                hintText: l10n.enterGuardType,
                inputFormatters: [FilteringTextInputFormatter.allow(RegExp(r'[a-zA-Z\s]'))],
              ),
            ],
          ),
        ),
        action: Row(
          spacing: Spacing.small,
          children: [
            Flexible(
              child: ElevatedButton(
                onPressed: () => context.pop(),
                style: ElevatedButtonSecondaryStyle(context),
                child: Text(context.localizations.cancel),
              ),
            ),
            Flexible(
              child: ElevatedButton(
                onPressed: () async {
                  if (typeTextController.text.isEmpty) {
                    showErrorMessage(context: context, content: l10n.pleaseAddGuardType);
                    return;
                  }
                  final name = typeTextController.text.trim();
                  bool isSuccess = false;

                  if (isEdit) {
                    isSuccess = await context.read<CreateGuardTypeBloc>().onUpdateGuardType(
                      updatedType: existingType.copyWith(title: name),
                      index: index!,
                    );
                    if (isSuccess && context.mounted) {
                      showSuccessMessage(context: context, content: context.localizations.guardTypeUpdatedSuccessfully);
                    }
                  } else {
                    isSuccess = await context.read<CreateGuardTypeBloc>().onCreateGuardType(guardType: name);
                    if (isSuccess && context.mounted) {
                      showSuccessMessage(context: context, content: context.localizations.guardTypeCreatedSuccessfully);
                    }
                  }

                  if (context.mounted) {
                    context.pop(isSuccess);
                  }
                },
                style: ElevatedButtonPrimaryStyle(context),
                child: Text(isEdit ? l10n.update : l10n.create),
              ),
            ),
          ],
        ),
        // description: '------------------------------------',
        descriptionTextAlign: AlignmentDirectional.center,
      );
    },
  );

  return result ?? false;
}
