import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:gap/gap.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/services/network/response/bank_bonus_overtime.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs/circle_avatar.dart';
import 'package:security_saas/src/utils/input_formatters.dart';

class BankBonusOvertimeArgs {
  final String? id;
  final int? month;
  final int? year;
  final int? assigneeUserType;

  const BankBonusOvertimeArgs({this.id, this.month, this.year, this.assigneeUserType});

  Map<String, dynamic> toMap() {
    return {'id': id, 'month': month, 'year': year, 'assigneeUserType': assigneeUserType};
  }

  factory BankBonusOvertimeArgs.fromMap(Map<String, dynamic> map) {
    return BankBonusOvertimeArgs(
      id: map['id'] as String?,
      month: map['month'] as int?,
      year: map['year'] as int?,
      assigneeUserType: map['assigneeUserType'] as int?,
    );
  }
}

String? payrollUserTypeLabel(BuildContext context, int? userType) {
  if (userType == UserType.siteSupervisor.value) return context.localizations.siteSupervisor;
  if (userType == UserType.guard.value) return context.localizations.employee;
  return null;
}

class _PayrollPersonIdentity extends StatelessWidget {
  const _PayrollPersonIdentity({required this.data, this.muted = false, this.showDivider = false, this.trailing});

  final BankBonusOvertimeResponse data;
  final bool muted;
  final bool showDivider;
  final Widget? trailing;

  @override
  Widget build(BuildContext context) {
    final textTheme = context.textTheme;
    final color = muted ? context.colorScheme.onSurface.applyOpacity(0.5) : null;
    final typeLabel = payrollUserTypeLabel(context, data.userType);

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(data.name ?? '', style: textTheme.titleMedium?.copyWith(color: color)),
        if (typeLabel != null) ...[
          const Gap(Spacing.xSmall),
          Text(typeLabel, style: textTheme.labelMedium?.copyWith(color: color ?? context.colorScheme.primary)),
        ],
        const Gap(Spacing.xSmall),
        Text(data.email ?? '', style: textTheme.titleSmall?.copyWith(color: color)),
        if (trailing != null) ...[const Gap(Spacing.xSmall), trailing!],
        if (showDivider) ...[const Gap(Spacing.xSmall), const CommonDivider(paddingSize: Spacing.none)],
      ],
    );
  }
}

class SliverBankBonusOvertimeList extends StatelessWidget {
  const SliverBankBonusOvertimeList({super.key, required this.itemCount, required this.itemBuilder});

  final int itemCount;
  final NullableIndexedWidgetBuilder itemBuilder;

  @override
  Widget build(BuildContext context) {
    return SliverSafeArea(
      top: false,
      bottom: false,
      minimum: const EdgeInsets.symmetric(horizontal: Spacing.large, vertical: Spacing.large),
      sliver: SliverList.separated(
        itemCount: itemCount,
        itemBuilder: itemBuilder,
        separatorBuilder: (context, index) => const Gap(Spacing.large),
      ),
    );
  }
}

class BankBonusOvertimeItemView extends StatelessWidget {
  const BankBonusOvertimeItemView({super.key, required this.data, this.showBankDetails = false});

  final BankBonusOvertimeResponse data;
  final bool showBankDetails;

  @override
  Widget build(BuildContext context) {
    final ThemeData(:colorScheme) = context.theme;
    final localizations = context.localizations;
    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: CommonCard(
          child: Padding(
            padding: const EdgeInsetsDirectional.only(
              start: Spacing.normal,
              end: Spacing.normal,
              top: Spacing.normal,
              bottom: Spacing.normal,
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  crossAxisAlignment: CrossAxisAlignment.center,
                  spacing: Spacing.normal,
                  children: [
                    data.profileImage.isNullOrEmpty
                        ? const CommonCircleAvatarIcon(iconAsset: SvgIcons.icnProfile)
                        : Container(
                            decoration: BoxDecoration(
                              shape: BoxShape.circle,
                              border: Border.all(color: colorScheme.onSecondaryContainer),
                            ),
                            child: ClipOval(
                              child: NetworkImageBuilder(
                                imageUrl: '${AppEnvironment.fromDartEnvironment().imageBaseUrl}${data.profileImage}',
                                fit: BoxFit.cover,
                                height: 48,
                                width: 48,
                                placeholderBuilder: (context) => const UserAvatar(),
                              ),
                            ),
                          ),
                    Expanded(child: _PayrollPersonIdentity(data: data, showDivider: true)),
                  ],
                ),
                const Gap(Spacing.medium),
                if (showBankDetails) ...[
                  Text(localizations.bankDetails, style: context.textTheme.titleMedium?.copyWith(fontSize: 14)),
                  const Gap(Spacing.xSmall),
                  Text('${localizations.accountHolderName}: ${_safeValue(data.bankDetails?.accountHolderName)}'),
                  Text('${localizations.accountNumber}: ${_safeValue(data.bankDetails?.accountNumber)}'),
                  Text('${localizations.bankName}: ${_safeValue(data.bankDetails?.bankName)}'),
                  Text('${localizations.swiftCode}: ${_safeValue(data.bankDetails?.swiftCode)}'),
                ] else ...[
                  Text('${localizations.bonus}: KWD ${_safeBonusValue(data.salaryData?.bonus.toString())}'),
                  Text(
                    '${localizations.penaltyDeduction}: KWD ${_safeBonusValue((data.salaryData?.penaltyDeductions ?? 0).toString())}',
                  ),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }

  String _safeValue(String? value) {
    return value?.trim().isNotEmpty == true ? value! : '-';
  }

  String _safeBonusValue(String? value) {
    return value?.trim().isNotEmpty == true ? value! : '0';
  }
}

class BonusEditDraft {
  BonusEditDraft({
    required this.id,
    required this.name,
    required this.email,
    required this.bonus,
    required this.bonusNote,
    required this.originalBonus,
    required this.originalNote,
    required this.penalty,
    required this.salary,
  });

  final String id;
  final String name;
  final String email;
  String bonus;
  String bonusNote;
  final String originalBonus;
  final String originalNote;
  final String penalty;
  final SalaryData? salary;

  factory BonusEditDraft.fromResponse(BankBonusOvertimeResponse data) {
    final bonus = bonusAmountText(data.salaryData?.bonus);
    final note = data.salaryData?.bonusNote ?? '';
    return BonusEditDraft(
      id: data.id ?? '',
      name: data.name ?? '',
      email: data.email ?? '',
      bonus: bonus,
      bonusNote: note,
      originalBonus: bonus,
      originalNote: note,
      penalty: bonusAmountText(data.salaryData?.penaltyDeductions),
      salary: data.salaryData,
    );
  }
}

class BonusNoteIssue {
  const BonusNoteIssue({required this.id, required this.name, required this.email});

  final String id;
  final String name;
  final String email;
}

String bonusAmountText(num? value) {
  if (value == null || value == 0) return '';
  final amount = value.toDouble();
  if (amount == amount.roundToDouble()) return amount.toInt().toString();
  return amount.toStringAsFixed(2);
}

double parseBonusAmount(String? value) {
  final parsed = double.tryParse((value ?? '').trim());
  if (parsed == null || parsed.isNaN) return 0;
  return double.parse(parsed.toStringAsFixed(2));
}

double computeBonusNetPay({required SalaryData? salary, required double bonus, required double penalty}) {
  final wage = salary?.presentDaysWage ?? 0;
  final overtime = salary?.overtimeAmount ?? 0;
  final leave = salary?.leaveDeductions ?? 0;
  final absent = salary?.absentDeductions ?? 0;
  final tax = salary?.taxAmount ?? 0;
  final net = wage + overtime + bonus - leave - absent - penalty - tax;
  return net > 0 ? net : 0;
}

String formatBonusCurrency(double value) => 'KWD ${value.toStringAsFixed(2)}';

class BonusEditCard extends StatefulWidget {
  const BonusEditCard({
    super.key,
    required this.data,
    required this.selected,
    required this.highlighted,
    required this.noteError,
    required this.draft,
    required this.onSelected,
    required this.onChanged,
    this.scrollKey,
  });

  final BankBonusOvertimeResponse data;
  final bool selected;
  final bool highlighted;
  final String? noteError;
  final BonusEditDraft? draft;
  final ValueChanged<bool> onSelected;
  final void Function(String bonus, String note) onChanged;
  final Key? scrollKey;

  @override
  State<BonusEditCard> createState() => _BonusEditCardState();
}

class _BonusEditCardState extends State<BonusEditCard> {
  late final TextEditingController _bonus;
  late final TextEditingController _note;

  @override
  void initState() {
    super.initState();
    final salary = widget.data.salaryData;
    _bonus = TextEditingController(text: widget.draft?.bonus ?? bonusAmountText(salary?.bonus));
    _note = TextEditingController(text: widget.draft?.bonusNote ?? salary?.bonusNote ?? '');
    _bonus.addListener(_emit);
    _note.addListener(_emit);
  }

  @override
  void didUpdateWidget(covariant BonusEditCard oldWidget) {
    super.didUpdateWidget(oldWidget);
    final deselected = oldWidget.selected && !widget.selected;
    final salaryChanged = !widget.selected && widget.data.salaryData != oldWidget.data.salaryData;
    if (deselected || salaryChanged) {
      _bonus.text = bonusAmountText(widget.data.salaryData?.bonus);
      _note.text = widget.data.salaryData?.bonusNote ?? '';
    }
  }

  void _emit() {
    widget.onChanged(_bonus.text, _note.text);
  }

  @override
  void dispose() {
    _bonus.removeListener(_emit);
    _note.removeListener(_emit);
    _bonus.dispose();
    _note.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final ThemeData(:colorScheme, :textTheme) = context.theme;
    final localizations = context.localizations;
    final released = widget.data.payslipReleased == true;
    final enabled = widget.selected && !released;
    final salary = widget.data.salaryData;

    return KeyedSubtree(
      key: widget.scrollKey,
      child: Center(
        child: ConstrainedBox(
          constraints: LayoutConstraints.medium,
          child: DecoratedBox(
            decoration: BoxDecoration(
              borderRadius: ShapeBorderRadius.medium,
              border: widget.highlighted ? Border.all(color: colorScheme.error, width: 1.5) : null,
            ),
            child: CommonCard(
              child: Padding(
                padding: const EdgeInsetsDirectional.all(Spacing.normal),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.center,
                      children: [
                        if (!released && widget.data.id != null)
                          Checkbox(
                            value: widget.selected,
                            side: BorderSide(color: colorScheme.onPrimaryContainer, width: 1.5),
                            activeColor: colorScheme.primary,
                            checkColor: colorScheme.onPrimary,
                            onChanged: (value) => widget.onSelected(value ?? false),
                          ),
                        _BonusAvatar(data: widget.data),
                        const Gap(Spacing.normal),
                        Expanded(
                          child: _PayrollPersonIdentity(
                            data: widget.data,
                            muted: released,
                            trailing: released
                                ? Text(
                                    localizations.payslipReleased,
                                    style: textTheme.labelSmall?.copyWith(color: colorScheme.onSurface.applyOpacity(0.6)),
                                  )
                                : null,
                          ),
                        ),
                      ],
                    ),
                    const Gap(Spacing.medium),
                    CommonTextField(
                      controller: _bonus,
                      enabled: enabled,
                      keyboardType: const TextInputType.numberWithOptions(decimal: true),
                      inputFormatters: [BonusAmountInputFormatter()],
                      inputFieldLabel: localizations.bonus,
                      hintText: localizations.enterBonus,
                      textInputAction: TextInputAction.next,
                    ),
                    const Gap(Spacing.medium),
                    CommonTextField(
                      controller: _note,
                      enabled: enabled,
                      maxLength: 200,
                      counterText: '',
                      maxLines: 2,
                      inputFieldLabel: localizations.bonusNote,
                      hintText: localizations.enterBonusNote,
                      errorText: widget.noteError,
                      textInputAction: TextInputAction.done,
                    ),
                    const Gap(Spacing.small),
                    _AmountRow(
                      label: localizations.penaltyDeduction,
                      value: formatBonusCurrency(salary?.penaltyDeductions ?? 0),
                    ),
                    const Gap(Spacing.xSmall),
                    ListenableBuilder(
                      listenable: _bonus,
                      builder: (context, _) {
                        final net = computeBonusNetPay(
                          salary: salary,
                          bonus: parseBonusAmount(_bonus.text),
                          penalty: salary?.penaltyDeductions ?? 0,
                        );
                        return _AmountRow(
                          label: localizations.netPay,
                          value: formatBonusCurrency(net),
                          emphasize: true,
                        );
                      },
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _BonusAvatar extends StatelessWidget {
  const _BonusAvatar({required this.data});

  final BankBonusOvertimeResponse data;

  @override
  Widget build(BuildContext context) {
    final ThemeData(:colorScheme) = context.theme;
    if (data.profileImage.isNullOrEmpty) {
      return const CommonCircleAvatarIcon(iconAsset: SvgIcons.icnProfile);
    }
    return Container(
      decoration: BoxDecoration(
        shape: BoxShape.circle,
        border: Border.all(color: colorScheme.onSecondaryContainer),
      ),
      child: ClipOval(
        child: NetworkImageBuilder(
          imageUrl: '${AppEnvironment.fromDartEnvironment().imageBaseUrl}${data.profileImage}',
          fit: BoxFit.cover,
          height: 48,
          width: 48,
          placeholderBuilder: (context) => const UserAvatar(),
        ),
      ),
    );
  }
}

class _AmountRow extends StatelessWidget {
  const _AmountRow({required this.label, required this.value, this.emphasize = false});

  final String label;
  final String value;
  final bool emphasize;

  @override
  Widget build(BuildContext context) {
    final style = context.textTheme.bodyMedium?.copyWith(fontWeight: emphasize ? FontWeight.w700 : FontWeight.w500);
    return Row(
      children: [
        Expanded(child: Text(label, style: style)),
        Text(value, style: style?.copyWith(color: emphasize ? context.colorScheme.primary : null)),
      ],
    );
  }
}

class BankBonusOvertimeShimmer extends StatelessWidget {
  const BankBonusOvertimeShimmer({super.key, this.showBankDetails = false});

  final bool showBankDetails;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: ConstrainedBox(
        constraints: LayoutConstraints.medium,
        child: CommonCard(
          child: Padding(
            padding: const EdgeInsets.all(Spacing.normal),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Row(
                  crossAxisAlignment: CrossAxisAlignment.center,
                  children: [
                    IconShimmer(),
                    Gap(Spacing.normal),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          TextShimmer(width: 120),
                          Gap(Spacing.xSmall),
                          TextShimmer(width: 160),
                          Gap(Spacing.xSmall),
                          CommonDivider(paddingSize: Spacing.none),
                        ],
                      ),
                    ),
                  ],
                ),
                const Gap(Spacing.medium),
                if (showBankDetails) ...[
                  const TextShimmer(width: 90),
                  const Gap(Spacing.small),
                  const TextShimmer(width: 160),
                  const Gap(Spacing.small),
                  const TextShimmer(width: 160),
                  const Gap(Spacing.small),
                  const TextShimmer(width: 160),
                  const Gap(Spacing.small),
                  const TextShimmer(width: 160),
                ] else ...[
                  const TextShimmer(width: 120),
                  const Gap(Spacing.small),
                  const TextShimmer(width: 100),
                ],
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class BankEditDraft {
  BankEditDraft({
    required this.id,
    required this.accountHolderName,
    required this.accountNumber,
    required this.bankName,
    required this.swiftCode,
  });

  final String id;
  String accountHolderName;
  String accountNumber;
  String bankName;
  String swiftCode;

  factory BankEditDraft.fromResponse(BankBonusOvertimeResponse data) {
    final bank = data.bankDetails;
    return BankEditDraft(
      id: data.id ?? '',
      accountHolderName: bank?.accountHolderName?.trim() ?? '',
      accountNumber: bank?.accountNumber?.trim() ?? '',
      bankName: bank?.bankName?.trim() ?? '',
      swiftCode: bank?.swiftCode?.trim() ?? '',
    );
  }
}

class BankFieldErrors {
  const BankFieldErrors({this.accountHolderName, this.accountNumber, this.bankName, this.swiftCode});

  final String? accountHolderName;
  final String? accountNumber;
  final String? bankName;
  final String? swiftCode;

  bool get hasError =>
      accountHolderName != null || accountNumber != null || bankName != null || swiftCode != null;
}

BankFieldErrors validateBankDraft(BankEditDraft draft, AppLocalizations localizations) {
  return BankFieldErrors(
    accountHolderName: _validateBankText(
      draft.accountHolderName,
      min: 2,
      max: 55,
      requiredMessage: localizations.pleaseEnterAccountHolderName,
      minMessage: localizations.accountHolderNameMin,
      maxMessage: localizations.accountHolderNameMax,
    ),
    accountNumber: _validateBankText(
      draft.accountNumber,
      min: 16,
      max: 30,
      requiredMessage: localizations.pleaseEnterBankAccountNumber,
      minMessage: localizations.accountNumberMin,
      maxMessage: localizations.accountNumberMax,
    ),
    bankName: _validateBankText(
      draft.bankName,
      min: 2,
      max: 55,
      requiredMessage: localizations.pleaseEnterBankName,
      minMessage: localizations.bankNameMin,
      maxMessage: localizations.bankNameMax,
    ),
    swiftCode: _validateBankText(
      draft.swiftCode,
      min: 8,
      max: 16,
      requiredMessage: localizations.pleaseEnterSwiftCode,
      minMessage: localizations.swiftCodeMin,
      maxMessage: localizations.swiftCodeMax,
    ),
  );
}

String? _validateBankText(
  String value, {
  required int min,
  required int max,
  required String requiredMessage,
  required String minMessage,
  required String maxMessage,
}) {
  final trimmed = value.trim();
  if (trimmed.isEmpty) return requiredMessage;
  if (trimmed.length < min) return minMessage;
  if (trimmed.length > max) return maxMessage;
  return null;
}

class BankEditCard extends StatefulWidget {
  const BankEditCard({
    super.key,
    required this.data,
    required this.selected,
    required this.highlighted,
    required this.errors,
    required this.draft,
    required this.onSelected,
    required this.onChanged,
    this.scrollKey,
  });

  final BankBonusOvertimeResponse data;
  final bool selected;
  final bool highlighted;
  final BankFieldErrors? errors;
  final BankEditDraft? draft;
  final ValueChanged<bool> onSelected;
  final void Function(String holder, String account, String bank, String swift) onChanged;
  final Key? scrollKey;

  @override
  State<BankEditCard> createState() => _BankEditCardState();
}

class _BankEditCardState extends State<BankEditCard> {
  late final TextEditingController _holder;
  late final TextEditingController _account;
  late final TextEditingController _bank;
  late final TextEditingController _swift;

  @override
  void initState() {
    super.initState();
    final bank = widget.data.bankDetails;
    _holder = TextEditingController(text: widget.draft?.accountHolderName ?? bank?.accountHolderName ?? '');
    _account = TextEditingController(text: widget.draft?.accountNumber ?? bank?.accountNumber ?? '');
    _bank = TextEditingController(text: widget.draft?.bankName ?? bank?.bankName ?? '');
    _swift = TextEditingController(text: widget.draft?.swiftCode ?? bank?.swiftCode ?? '');
    _holder.addListener(_emit);
    _account.addListener(_emit);
    _bank.addListener(_emit);
    _swift.addListener(_emit);
  }

  @override
  void didUpdateWidget(covariant BankEditCard oldWidget) {
    super.didUpdateWidget(oldWidget);
    final deselected = oldWidget.selected && !widget.selected;
    final bankChanged = !widget.selected && !_sameBank(widget.data.bankDetails, oldWidget.data.bankDetails);
    if (deselected || bankChanged) {
      final bank = widget.data.bankDetails;
      _holder.text = bank?.accountHolderName ?? '';
      _account.text = bank?.accountNumber ?? '';
      _bank.text = bank?.bankName ?? '';
      _swift.text = bank?.swiftCode ?? '';
    }
  }

  bool _sameBank(dynamic next, dynamic previous) {
    return next?.accountHolderName == previous?.accountHolderName &&
        next?.accountNumber == previous?.accountNumber &&
        next?.bankName == previous?.bankName &&
        next?.swiftCode == previous?.swiftCode;
  }

  void _emit() {
    widget.onChanged(_holder.text, _account.text, _bank.text, _swift.text);
  }

  @override
  void dispose() {
    _holder.removeListener(_emit);
    _account.removeListener(_emit);
    _bank.removeListener(_emit);
    _swift.removeListener(_emit);
    _holder.dispose();
    _account.dispose();
    _bank.dispose();
    _swift.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final ThemeData(:colorScheme, :textTheme) = context.theme;
    final localizations = context.localizations;
    final released = widget.data.payslipReleased == true;
    final enabled = widget.selected && !released;

    return KeyedSubtree(
      key: widget.scrollKey,
      child: Center(
        child: ConstrainedBox(
          constraints: LayoutConstraints.medium,
          child: DecoratedBox(
            decoration: BoxDecoration(
              borderRadius: ShapeBorderRadius.medium,
              border: widget.highlighted ? Border.all(color: colorScheme.error, width: 1.5) : null,
            ),
            child: CommonCard(
              child: Padding(
                padding: const EdgeInsetsDirectional.all(Spacing.normal),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.center,
                      children: [
                        if (!released && widget.data.id != null)
                          Checkbox(
                            value: widget.selected,
                            side: BorderSide(color: colorScheme.onPrimaryContainer, width: 1.5),
                            activeColor: colorScheme.primary,
                            checkColor: colorScheme.onPrimary,
                            onChanged: (value) => widget.onSelected(value ?? false),
                          ),
                        _BonusAvatar(data: widget.data),
                        const Gap(Spacing.normal),
                        Expanded(
                          child: _PayrollPersonIdentity(
                            data: widget.data,
                            muted: released,
                            trailing: released
                                ? Text(
                                    localizations.payslipReleased,
                                    style: textTheme.labelSmall?.copyWith(color: colorScheme.onSurface.applyOpacity(0.6)),
                                  )
                                : null,
                          ),
                        ),
                      ],
                    ),
                    const Gap(Spacing.medium),
                    CommonTextField(
                      controller: _holder,
                      enabled: enabled,
                      maxLength: 55,
                      counterText: '',
                      inputFormatters: [FilteringTextInputFormatter.allow(RegExp(r'[a-zA-Z ]'))],
                      inputFieldLabel: localizations.accountHolderName,
                      hintText: localizations.enterAccountHolderName,
                      errorText: widget.errors?.accountHolderName,
                      textInputAction: TextInputAction.next,
                    ),
                    const Gap(Spacing.medium),
                    CommonTextField(
                      controller: _account,
                      enabled: enabled,
                      maxLength: 30,
                      counterText: '',
                      inputFormatters: [FilteringTextInputFormatter.allow(RegExp(r'[a-zA-Z0-9 ]'))],
                      inputFieldLabel: localizations.accountNumber,
                      hintText: localizations.enterAccountNumber,
                      errorText: widget.errors?.accountNumber,
                      textInputAction: TextInputAction.next,
                    ),
                    const Gap(Spacing.medium),
                    CommonTextField(
                      controller: _bank,
                      enabled: enabled,
                      maxLength: 55,
                      counterText: '',
                      inputFormatters: [FilteringTextInputFormatter.allow(RegExp(r'[a-zA-Z0-9 ]'))],
                      inputFieldLabel: localizations.bankName,
                      hintText: localizations.enterBankName,
                      errorText: widget.errors?.bankName,
                      textInputAction: TextInputAction.next,
                    ),
                    const Gap(Spacing.medium),
                    CommonTextField(
                      controller: _swift,
                      enabled: enabled,
                      maxLength: 16,
                      counterText: '',
                      inputFormatters: [FilteringTextInputFormatter.allow(RegExp(r'[a-zA-Z0-9 ]'))],
                      inputFieldLabel: localizations.swiftCode,
                      hintText: localizations.enterSwiftCode,
                      errorText: widget.errors?.swiftCode,
                      textInputAction: TextInputAction.done,
                    ),
                  ],
                ),
              ),
            ),
          ),
        ),
      ),
    );
  }
}
