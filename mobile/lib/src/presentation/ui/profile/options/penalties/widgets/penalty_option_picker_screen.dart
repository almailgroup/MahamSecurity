import 'dart:async';

import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/data/model/penalty_option_model.dart';
import 'package:security_saas/src/data/repository/penalty_repository.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/logic/localization/localization_bloc.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';

class PenaltyOptionPickerScreen extends StatefulWidget {
  const PenaltyOptionPickerScreen({super.key, this.selectedOptionId});

  final String? selectedOptionId;

  @override
  State<PenaltyOptionPickerScreen> createState() => _PenaltyOptionPickerScreenState();
}

class _PenaltyOptionPickerScreenState extends State<PenaltyOptionPickerScreen> {
  final TextEditingController _searchController = TextEditingController();
  Timer? _debounce;

  List<PenaltyOptionModel> _allOptions = [];
  List<PenaltyOptionModel> _options = [];
  PenaltyOptionModel? _selectedOption;
  bool _loading = false;

  @override
  void initState() {
    super.initState();
    _fetchOptions();
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _searchController.dispose();
    super.dispose();
  }

  String get _languageCode => context.read<LocalizationBloc>().state.selectedLanguage.languageCode;

  Future<void> _fetchOptions() async {
    setState(() => _loading = true);
    try {
      final options = await RepositoryProvider.of<PenaltyRepository>(context).getActivePenaltyOptions(
        isPermission: true,
      );
      if (!mounted) return;
      setState(() {
        _allOptions = options;
        _options = options;
        _selectedOption = options.firstWhereOrNull((item) => item.id == widget.selectedOptionId);
        _loading = false;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _allOptions = [];
        _options = [];
        _loading = false;
      });
    }
  }

  void _onSearchChanged(String value) {
    if (_debounce?.isActive ?? false) _debounce!.cancel();
    _debounce = Timer(const Duration(milliseconds: 300), () {
      final query = value.trim().toLowerCase();
      setState(() {
        if (query.isEmpty) {
          _options = List.of(_allOptions);
        } else {
          _options = _allOptions
              .where((item) => item.dropdownLabel(_languageCode).toLowerCase().contains(query))
              .toList();
        }
      });
    });
  }

  @override
  Widget build(BuildContext context) {
    final l10n = context.localizations;
    final languageCode = context.select<LocalizationBloc, String>(
      (value) => value.state.selectedLanguage.languageCode,
    );

    return Scaffold(
      appBar: CustomAppBar(title: l10n.penaltyOptions),
      bottomNavigationBar: _options.isNotEmpty
          ? BottomButtonView(
              child: ElevatedButton(
                style: ElevatedButtonPrimaryStyle(context),
                onPressed: _selectedOption == null ? null : () => context.pop(_selectedOption),
                child: Text(l10n.continueLabel, style: TextStyle(color: context.colorScheme.onPrimary)),
              ),
            )
          : null,
      body: SafeArea(
        child: Padding(
          padding: PaddingValue.normal,
          child: Column(
            children: [
              CommonTextField(
                controller: _searchController,
                hintText: l10n.searchHere,
                onChanged: _onSearchChanged,
              ),
              const Gap(Spacing.normal),
              if (_loading)
                const Expanded(child: Center(child: LoadingIndicator(size: 32)))
              else if (_options.isEmpty)
                Expanded(
                  child: Center(
                    child: EmptyDataView(
                      icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
                      title: l10n.noPenaltyOptionsFound,
                    ),
                  ),
                )
              else
                Expanded(
                  child: ListView.separated(
                    itemCount: _options.length,
                    separatorBuilder: (_, _) => const Gap(Spacing.medium),
                    itemBuilder: (context, index) {
                      final option = _options[index];
                      final selected = _selectedOption?.id == option.id;

                      return Container(
                        decoration: BoxDecoration(
                          borderRadius: BorderRadius.circular(Spacing.small),
                          border: Border.all(
                            color: selected
                                ? context.colorScheme.primary
                                : context.colorScheme.onPrimaryContainer.withValues(alpha: 0.25),
                          ),
                        ),
                        child: ListTile(
                          minTileHeight: 50,
                          horizontalTitleGap: 0,
                          contentPadding: EdgeInsets.zero,
                          title: Text(option.dropdownLabel(languageCode)),
                          leading: Checkbox(
                            value: selected,
                            side: BorderSide(color: context.colorScheme.onPrimaryContainer, width: 1.5),
                            activeColor: context.colorScheme.primary,
                            checkColor: context.colorScheme.onPrimary,
                            onChanged: (_) => setState(() => _selectedOption = option),
                          ),
                          onTap: () => setState(() => _selectedOption = option),
                        ),
                      );
                    },
                  ),
                ),
            ],
          ),
        ),
      ),
    );
  }
}
