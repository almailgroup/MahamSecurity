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
import 'package:security_saas/src/utils/form_inputs/circle_avatar.dart';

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
                  CommonVerticalDivider(),
                  Expanded(child: Center(child: TextShimmer(width: 50))),
                  CommonVerticalDivider(),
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
      minimum: const EdgeInsets.symmetric(horizontal: Spacing.large),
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
    this.showDeleteButton = true,
    this.showEditButton = true,
  });

  final GuardType data;
  final VoidCallback onTapEdit;
  final VoidCallback onTapActiveInactive;
  final VoidCallback onTapDelete;
  final bool isActiveBool;
  final TextTheme textTheme;
  final ColorScheme colorScheme;
  final AppLocalizations l10n;
  final bool showDeleteButton;
  final bool showEditButton;

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;
    return ConstrainedBox(
      constraints: LayoutConstraints.medium,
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
                  const CommonCircleAvatarIcon(iconAsset: SvgIcons.icnProfile),
                  const Gap(Spacing.normal),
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
                                    color: data.isActive == ActiveStatus.active.value
                                        ? StatusColor.of(context).success
                                        : context.colorScheme.error,
                                  ),
                                ),
                                const Gap(Spacing.xSmall),
                                Text(
                                  data.isActive == ActiveStatus.active.value
                                      ? (ActiveStatus.active.getLocalizedValue())
                                      : (ActiveStatus.inactive.getLocalizedValue()),
                                  style: context.textTheme.bodyMedium?.copyWith(
                                    color: data.isActive == ActiveStatus.active.value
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
                          ? (ActiveStatus.inactive.getLocalizedValue())
                          : (ActiveStatus.active.getLocalizedValue()),
                      style: context.textTheme.bodyMedium?.copyWith(
                        color: data.isActive == 1 ? context.colorScheme.error : StatusColor.of(context).success,
                      ),
                    ),
                  ),
                ),
                if (showEditButton) ...[
                  CommonVerticalDivider(color: context.colorScheme.onPrimaryContainer.applyOpacity(0.5)),
                  Expanded(
                    child: TextButton(
                      style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
                      onPressed: onTapEdit,
                      child: Text(
                        localizations.edit,
                        style: context.textTheme.bodyMedium?.copyWith(color: colorScheme.onPrimaryContainer),
                      ),
                    ),
                  ),
                ],
                if (showDeleteButton) ...[
                  CommonVerticalDivider(color: context.colorScheme.onPrimaryContainer.applyOpacity(0.5)),
                  Expanded(
                    child: TextButton(
                      style: const ButtonStyle(overlayColor: WidgetStatePropertyAll(Colors.transparent)),
                      onPressed: () => onDeleteGuardType(l10n: l10n, context: context, onTap: onTapDelete),
                      child: Text(
                        localizations.delete,
                        style: context.textTheme.bodyMedium?.copyWith(color: colorScheme.error),
                      ),
                    ),
                  ),
                ],
              ],
            ),
          ],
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
        title: isActive ? l10n.inactiveEmployeeTypeTitle : l10n.activeEmployeeTypeTitle,
        description: isActive ? l10n.areYouSureWantToInactiveEmployeeTypeDesc : l10n.areYouSureWantToActiveEmployeeTypeDesc,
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

const _employeeTypeMinLength = 5;
const _employeeTypeMaxLength = 50;

bool _isEmployeeTypeNameValid(String value) {
  final length = value.trim().length;
  return length >= _employeeTypeMinLength && length <= _employeeTypeMaxLength;
}

String? _employeeTypeNameError(AppLocalizations l10n, String value) {
  final length = value.trim().length;
  if (length == 0 || _isEmployeeTypeNameValid(value)) return null;
  if (length < _employeeTypeMinLength) {
    return l10n.minimumMinlengthCharactersRequired(_employeeTypeMinLength);
  }
  return l10n.maximumMaxlengthCharactersOnlyAllowed(_employeeTypeMaxLength);
}

/// create or update guard type dialog
Future<bool> createOrUpdateGuardTypeDialog({required BuildContext context, GuardType? existingType, int? index}) async {
  final l10n = context.localizations;
  final createGuardTypeBloc = context.read<CreateGuardTypeBloc>();
  final typeTextController = TextEditingController(text: existingType?.title ?? '');
  final nameNotifier = ValueNotifier<String>(typeTextController.text);

  final result = await showDialog<bool>(
    context: context,
    builder: (_) {
      final isEdit = existingType != null;
      return CustomAlertDialog(
        title: isEdit ? l10n.updateEmployeeType : l10n.createEmployeeType,
        descriptionWidget: ValueListenableBuilder<String>(
          valueListenable: nameNotifier,
          builder: (context, name, _) {
            return Padding(
              padding: const EdgeInsetsGeometry.only(top: Spacing.small + 2),
              child: Column(
                spacing: Spacing.small,
                mainAxisSize: MainAxisSize.min,
                children: [
                  CommonTextField(
                    controller: typeTextController,
                    hintText: l10n.enterEmployeeType,
                    errorText: _employeeTypeNameError(l10n, name),
                    inputFormatters: [
                      FilteringTextInputFormatter.allow(RegExp(r'[a-zA-Z\s]')),
                      LengthLimitingTextInputFormatter(_employeeTypeMaxLength),
                    ],
                    onChanged: (value) => nameNotifier.value = value,
                  ),
                ],
              ),
            );
          },
        ),
        action: ValueListenableBuilder<String>(
          valueListenable: nameNotifier,
          builder: (ctx, name, _) {
            final canSubmit = _isEmployeeTypeNameValid(name);
            return Row(
              spacing: Spacing.small,
              children: [
                Flexible(
                  child: ElevatedButton(
                    onPressed: () => ctx.pop(),
                    style: ElevatedButtonSecondaryStyle(ctx),
                    child: Text(ctx.localizations.cancel),
                  ),
                ),
                Flexible(
                  child: ElevatedButton(
                    onPressed: canSubmit
                        ? () async {
                            final name = typeTextController.text.trim();
                            if (!_isEmployeeTypeNameValid(name)) return;
                            bool isSuccess = false;

                            if (isEdit) {
                              isSuccess = await createGuardTypeBloc.onUpdateGuardType(
                                updatedType: existingType.copyWith(title: name),
                                index: index!,
                              );
                              if (isSuccess && ctx.mounted) {
                                showSuccessMessage(
                                  context: ctx,
                                  content: ctx.localizations.employeeTypeUpdatedSuccessfully,
                                );
                              }
                            } else {
                              isSuccess = await createGuardTypeBloc.onCreateGuardType(guardType: name);
                              if (isSuccess && ctx.mounted) {
                                showSuccessMessage(
                                  context: ctx,
                                  content: ctx.localizations.employeeTypeCreatedSuccessfully,
                                );
                              }
                            }

                            if (ctx.mounted) {
                              ctx.pop(isSuccess);
                            }
                          }
                        : null,
                    style: ElevatedButtonPrimaryStyle(ctx),
                    child: Text(isEdit ? l10n.update : l10n.create),
                  ),
                ),
              ],
            );
          },
        ),
        // description: '------------------------------------',
        descriptionTextAlign: AlignmentDirectional.center,
      );
    },
  );

  nameNotifier.dispose();
  return result ?? false;
}

/// filter guard type dialog
Future<String?> commonFilterStatusDialog({
  required BuildContext context,
  required String? selectStatus,
  VoidCallback? onClearFilter,
  String? subtitle,
}) async {
  final l10n = context.localizations;
  final statusList = [
    ActiveStatus.all.getLocalizedValue(),
    ActiveStatus.active.getLocalizedValue(),
    ActiveStatus.inactive.getLocalizedValue(),
  ];
  String? tempStatus = selectStatus;

  return await showModalBottomSheet<String?>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    backgroundColor: Colors.transparent,
    builder: (dialogContext) {
      return StatefulBuilder(
        builder: (ctx, setState) {
          return CommonFilterBottomSheet(
            title: l10n.filter,
            subtitle: subtitle ?? l10n.employeeTypeTitle,
            onClear: onClearFilter != null
                ? () {
                    onClearFilter();
                    ctx.pop();
                  }
                : null,
            onApply: () {
              if (ctx.mounted) {
                ctx.pop(tempStatus);
              }
            },
            child: Column(
              spacing: Spacing.medium,
              mainAxisSize: MainAxisSize.min,
              children: [
                InputFieldDecoration(
                  labelText: l10n.selectStatus,
                  child: CustomDropDown(
                    items: statusList,
                    value: tempStatus,
                    dropDownPadding: false,
                    onChanged: (value) => setState(() => tempStatus = value),
                    hintText: '',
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
