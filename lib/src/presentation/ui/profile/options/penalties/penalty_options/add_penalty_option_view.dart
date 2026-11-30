import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/core/base/progress_status.dart';
import 'package:security_saas/src/data/model/penalty_option_model.dart';
import 'package:security_saas/src/data/repository/penalty_repository.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/user_profile/user_profile_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/penalty_options/logic/add_penalty_option_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/penalties/penalty_options/logic/add_penalty_option_state.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/form_inputs/extra_field.dart';
import 'package:security_saas/src/utils/input_formatters.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class AddPenaltyOptionView extends StatelessWidget {
  const AddPenaltyOptionView({super.key, this.editOption, this.readOnly = false});

  final PenaltyOptionModel? editOption;
  final bool readOnly;

  @override
  Widget build(BuildContext context) {
    final userType = context.select<UserProfileBloc, int?>((value) => value.state.data?.userType);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    if (userType == UserType.companyRole.value) {
      final allowed = readOnly
          ? rolePermissionList.contains(RolePermissionEnum.penaltyOptionList.key)
          : editOption == null
          ? rolePermissionList.contains(RolePermissionEnum.penaltyOptionAdd.key)
          : rolePermissionList.contains(RolePermissionEnum.penaltyOptionUpdate.key);
      if (!allowed) {
        return Scaffold(
          appBar: CustomAppBar(title: context.localizations.penaltyOptions),
          body: const AccessDeniedView(),
        );
      }
    }

    return BlocProvider(
      create: (context) => AddPenaltyOptionCubit(
        repository: RepositoryProvider.of<PenaltyRepository>(context),
        loadingHandler: LoadingDialogHandler(context: context),
        editOption: editOption,
        readOnly: readOnly,
      ),
      child: BlocListener<AddPenaltyOptionCubit, AddPenaltyOptionState>(
        listenWhen: (prev, curr) => prev.status != curr.status,
        listener: (context, state) {
          if (state.status case ProgressStatusSuccess<bool>()) {
            showSuccessMessage(
              context: context,
              content: state.isEditMode
                  ? context.localizations.penaltyOptionUpdatedSuccessfully
                  : context.localizations.penaltyOptionCreatedSuccessfully,
            );
            if (context.mounted) context.pop(true);
          }
        },
        child: const _AddPenaltyOptionBody(),
      ),
    );
  }
}

class _AddPenaltyOptionBody extends StatefulWidget {
  const _AddPenaltyOptionBody();

  @override
  State<_AddPenaltyOptionBody> createState() => _AddPenaltyOptionBodyState();
}

class _AddPenaltyOptionBodyState extends State<_AddPenaltyOptionBody> with SingleTickerProviderStateMixin {
  late final TabController _tabController;
  late final TextEditingController _titleController;
  late final TextEditingController _amountController;
  late String _currentLangCode;

  @override
  void initState() {
    super.initState();
    _currentLangCode = kFormLanguageCodes.first;
    _tabController = TabController(length: kFormLanguageCodes.length, vsync: this);
    _titleController = TextEditingController();
    _amountController = TextEditingController();
    WidgetsBinding.instance.addPostFrameCallback((_) {
      final state = context.read<AddPenaltyOptionCubit>().state;
      _syncTitle(state);
      _amountController.text = state.amount;
    });
  }

  @override
  void dispose() {
    _tabController.dispose();
    _titleController.dispose();
    _amountController.dispose();
    super.dispose();
  }

  void _syncTitle(AddPenaltyOptionState state) {
    _titleController.text = state.titles[_currentLangCode]?.value ?? '';
  }

  void _onLanguageChanged(String langCode) {
    setState(() {
      _currentLangCode = langCode;
      _syncTitle(context.read<AddPenaltyOptionCubit>().state);
    });
  }

  String? _titleError(AddPenaltyOptionState state) {
    final input = state.titles[_currentLangCode];
    if (input == null || input.isPure || input.error == null) return null;
    final l10n = context.localizations;
    final langName = kLanguageFullNames[_currentLangCode] ?? _currentLangCode.toUpperCase();
    if (input.error == ExtraInputError.minLength) {
      return l10n.penaltyOptionNameMinLength(langName);
    }
    if (input.error == ExtraInputError.maxLength) {
      return l10n.penaltyOptionNameMaxLength(langName);
    }
    return l10n.penaltyOptionNameRequired(langName);
  }

  String? _amountError(AddPenaltyOptionState state) {
    if (!state.showValidation || state.isAmountValid) return null;
    return context.localizations.penaltyEnterValidPositiveAmount;
  }

  void _validateAndSave() {
    final cubit = context.read<AddPenaltyOptionCubit>();
    cubit.onSave();
    final invalidLang = cubit.state.firstInvalidLanguage();
    if (invalidLang != null) {
      final index = kFormLanguageCodes.indexOf(invalidLang);
      if (index >= 0) {
        _tabController.animateTo(index);
        _onLanguageChanged(invalidLang);
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final cubit = context.read<AddPenaltyOptionCubit>();
    final isView = cubit.state.isViewMode;
    final isEdit = cubit.state.isEditMode;
    final title = isView
        ? l10n.viewPenaltyOption
        : isEdit
        ? l10n.editPenaltyOption
        : l10n.addPenaltyOption;

    return Scaffold(
      appBar: CustomAppBar(title: title),
      bottomNavigationBar: isView
          ? null
          : BlocBuilder<AddPenaltyOptionCubit, AddPenaltyOptionState>(
              buildWhen: (prev, curr) => prev.status != curr.status,
              builder: (context, state) {
                final isProcessing = state.status is ProgressStatusProcessing;
                return BottomButtonView(
                  child: ElevatedButton(
                    style: ElevatedButtonPrimaryStyle(context),
                    onPressed: isProcessing ? null : _validateAndSave,
                    child: Text(
                      isEdit ? l10n.update : l10n.submit,
                      style: TextStyle(color: context.colorScheme.onPrimary),
                    ),
                  ),
                );
              },
            ),
      body: SingleChildScrollView(
        padding: PaddingValue.large,
        child: BlocBuilder<AddPenaltyOptionCubit, AddPenaltyOptionState>(
          builder: (context, state) {
            final langName = kLanguageFullNames[_currentLangCode] ?? _currentLangCode.toUpperCase();
            final isRtl = textDirectionForLang(_currentLangCode) == TextDirection.rtl;
            final titleError = _titleError(state);
            final amountError = _amountError(state);

            return Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text.rich(
                  TextSpan(
                    text: l10n.penaltyOption,
                    style: context.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w600),
                    children: [
                      TextSpan(
                        text: ' *',
                        style: TextStyle(color: context.colorScheme.error),
                      ),
                      TextSpan(
                        text: ' ${l10n.allLanguagesRequiredHint}',
                        style: context.textTheme.bodySmall?.copyWith(color: context.colorScheme.onSurfaceVariant),
                      ),
                    ],
                  ),
                ),
                const Gap(Spacing.small),
                FillTabBar(
                  controller: _tabController,
                  onTap: (index) => _onLanguageChanged(kFormLanguageCodes[index]),
                  tabs: kFormLanguageCodes
                      .map((code) => Tab(text: kLanguageTabLabels[code]!))
                      .toList(),
                ),
                const Gap(Spacing.small),
                Directionality(
                  textDirection: isRtl ? TextDirection.rtl : TextDirection.ltr,
                  child: CommonTextField(
                    controller: _titleController,
                    enabled: !isView,
                    hintText: l10n.enterPenaltyOptionName(langName),
                    onChanged: (value) => cubit.onTitleChanged(_currentLangCode, value),
                    textCapitalization: TextCapitalization.sentences,
                  ),
                ),
                if (titleError != null) ...[
                  const Gap(4),
                  Text(
                    titleError,
                    style: context.textTheme.bodySmall?.copyWith(
                      color: context.colorScheme.error,
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                ],
                const Gap(Spacing.large),
                Text(
                  l10n.penaltyOptionAmount,
                  style: context.textTheme.titleMedium?.copyWith(fontWeight: FontWeight.w600),
                ),
                const Gap(Spacing.small),
                CommonTextField(
                  controller: _amountController,
                  enabled: !isView,
                  hintText: l10n.enterPenaltyAmount,
                  keyboardType: const TextInputType.numberWithOptions(decimal: true),
                  inputFormatters: [DecimalTextInputFormatter()],
                  onChanged: cubit.onAmountChanged,
                ),
                if (amountError != null) ...[
                  const Gap(4),
                  Text(
                    amountError,
                    style: context.textTheme.bodySmall?.copyWith(
                      color: context.colorScheme.error,
                      fontWeight: FontWeight.w500,
                    ),
                  ),
                ],
              ],
            );
          },
        ),
      ),
    );
  }
}
