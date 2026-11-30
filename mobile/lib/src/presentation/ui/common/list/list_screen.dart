import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/common/list/logic/list_screen_bloc.dart';
import 'package:security_saas/src/presentation/ui/common/list/logic/list_screen_event.dart';
import 'package:security_saas/src/presentation/ui/common/list/logic/list_screen_state.dart';

class CommonListArgs {
  final List<String>? data;
  final String? title;
  final String? selectedItem;
  final List<String>? multipleSelectedItems;
  final bool isMultiSelect;
  /// When this list item is selected, a reason text field is shown.
  final String? otherOption;
  final String? otherLabel;
  final String? otherHint;
  final String? initialOtherText;

  const CommonListArgs({
    this.data,
    this.title,
    this.selectedItem,
    this.isMultiSelect = false,
    this.multipleSelectedItems,
    this.otherOption,
    this.otherLabel,
    this.otherHint,
    this.initialOtherText,
  });

  Map<String, dynamic> toMap() {
    return {
      'data': data,
      'title': title,
      'selectedItem': selectedItem,
      'isMultiSelect': isMultiSelect,
      'multipleSelectedItems': multipleSelectedItems,
      'otherOption': otherOption,
      'otherLabel': otherLabel,
      'otherHint': otherHint,
      'initialOtherText': initialOtherText,
    };
  }

  factory CommonListArgs.fromMap(Map<String, dynamic> map) {
    return CommonListArgs(
      data: (map['data'] as List<dynamic>?)?.cast<String>(),
      title: map['title'] as String?,
      selectedItem: map['selectedItem'] as String?,
      isMultiSelect: map['isMultiSelect'] as bool? ?? false,
      multipleSelectedItems: (map['multipleSelectedItems'] as List<dynamic>?)?.cast<String>(),
      otherOption: map['otherOption'] as String?,
      otherLabel: map['otherLabel'] as String?,
      otherHint: map['otherHint'] as String?,
      initialOtherText: map['initialOtherText'] as String?,
    );
  }
}

class CommonListResult {
  const CommonListResult({required this.selectedItem, this.otherText});

  final String selectedItem;
  final String? otherText;
}

class CommonListScreen extends StatelessWidget {
  final CommonListArgs? args;

  const CommonListScreen({super.key, this.args});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (_) =>
          CommonListBloc()..add(InitializeList(args?.data ?? [], args?.selectedItem, args?.multipleSelectedItems)),
      child: _CommonListView(
        title: args?.title ?? '',
        isMultiSelect: args?.isMultiSelect ?? false,
        otherOption: args?.otherOption,
        otherLabel: args?.otherLabel,
        otherHint: args?.otherHint,
        initialOtherText: args?.initialOtherText,
      ),
    );
  }
}

class _CommonListView extends StatefulWidget {
  final String? title;
  final bool isMultiSelect;
  final String? otherOption;
  final String? otherLabel;
  final String? otherHint;
  final String? initialOtherText;

  const _CommonListView({
    required this.title,
    required this.isMultiSelect,
    this.otherOption,
    this.otherLabel,
    this.otherHint,
    this.initialOtherText,
  });

  @override
  State<_CommonListView> createState() => _CommonListViewState();
}

class _CommonListViewState extends State<_CommonListView> {
  late final TextEditingController _searchController;
  late final TextEditingController _otherController;
  late final FocusNode _otherFocusNode;

  @override
  void initState() {
    _searchController = TextEditingController();
    _otherController = TextEditingController(text: widget.initialOtherText ?? '');
    _otherFocusNode = FocusNode();
    super.initState();
  }

  @override
  void dispose() {
    _searchController.dispose();
    _otherController.dispose();
    _otherFocusNode.dispose();
    super.dispose();
  }

  bool _isOtherSelected(String? selectedItem) {
    final otherOption = widget.otherOption;
    if (otherOption == null || otherOption.isEmpty) return false;
    return (selectedItem ?? '').trim().toLowerCase() == otherOption.trim().toLowerCase();
  }

  void _focusOtherField() {
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (mounted) {
        _otherFocusNode.requestFocus();
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;

    return Scaffold(
      appBar: CustomAppBar(title: (widget.title ?? '').isNullOrEmpty ? localizations.list : widget.title),
      bottomNavigationBar: BlocBuilder<CommonListBloc, CommonListState>(
        builder: (context, state) {
          final selectedValue = widget.isMultiSelect
              ? (state.multipleSelectedItems.isNotEmpty ? state.multipleSelectedItems : null)
              : state.selectedItem;
          final isOtherSelected = !widget.isMultiSelect && _isOtherSelected(state.selectedItem);
          final otherValid = !isOtherSelected || _otherController.text.trim().length >= 2;

          return state.filteredItems.isNotEmpty
              ? BottomButtonView(
                  child: ElevatedButton(
                    style: ElevatedButtonPrimaryStyle(context),
                    onPressed: selectedValue != null && otherValid
                        ? () {
                            if (widget.isMultiSelect) {
                              final selected = List<String>.from(state.multipleSelectedItems);
                              final sortedSelected = state.allItems.where(selected.contains).toList();
                              context.pop(sortedSelected);
                            } else if (isOtherSelected) {
                              context.pop(
                                CommonListResult(
                                  selectedItem: state.selectedItem ?? '',
                                  otherText: _otherController.text.trim(),
                                ),
                              );
                            } else {
                              context.pop(selectedValue);
                            }
                          }
                        : null,
                    child: Text(localizations.continueLabel, style: TextStyle(color: context.colorScheme.onPrimary)),
                  ),
                )
              : const SizedBox();
        },
      ),
      body: SafeArea(
        child: BlocConsumer<CommonListBloc, CommonListState>(
          listenWhen: (previous, current) => previous.selectedItem != current.selectedItem,
          listener: (context, state) {
            if (_isOtherSelected(state.selectedItem)) {
              _focusOtherField();
            } else {
              _otherFocusNode.unfocus();
            }
          },
          builder: (context, state) {
            return Padding(
              padding: PaddingValue.normal,
              child: Column(
                children: [
                  if (state.filteredItems.isNotEmpty || _searchController.text.isNotEmpty)
                    CommonTextField(
                      onChanged: (value) => context.read<CommonListBloc>().add(SearchTextChanged(value)),
                      hintText: localizations.searchHere,
                      controller: _searchController,
                    ),
                  const Gap(Spacing.normal),
                  Expanded(
                    child: Builder(
                      builder: (context) {
                        if (state.filteredItems.isEmpty) {
                          return Center(
                            child: EmptyDataView(
                              icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
                              title: localizations.noListFound,
                            ),
                          );
                        }
                        return ListView.separated(
                          itemCount: state.filteredItems.length,
                          itemBuilder: (context, index) {
                            final item = state.filteredItems[index];
                            final selected = widget.isMultiSelect
                                ? state.multipleSelectedItems.contains(item)
                                : state.selectedItem == item;
                            final showOtherField = selected && _isOtherSelected(item);

                            return Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Container(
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
                                    contentPadding: EdgeInsetsGeometry.zero,
                                    title: Text(item),
                                    leading: Checkbox(
                                      value: selected,
                                      side: BorderSide(color: context.colorScheme.onPrimaryContainer, width: 1.5),
                                      activeColor: context.colorScheme.primary,
                                      checkColor: context.colorScheme.onPrimary,
                                      onChanged: (_) => context.read<CommonListBloc>().add(
                                        SelectItem(item, isMultiSelect: widget.isMultiSelect),
                                      ),
                                    ),
                                    onTap: () => context.read<CommonListBloc>().add(
                                      SelectItem(item, isMultiSelect: widget.isMultiSelect),
                                    ),
                                  ),
                                ),
                                if (showOtherField) ...[
                                  const Gap(Spacing.normal),
                                  InputFieldDecoration(
                                    labelText: widget.otherLabel ?? localizations.reason,
                                    isRequired: true,
                                    child: CommonTextField(
                                      controller: _otherController,
                                      focusNode: _otherFocusNode,
                                      autofocus: true,
                                      maxLines: 3,
                                      maxLength: 255,
                                      hintText: widget.otherHint ?? localizations.pleaseEnterReason,
                                      textInputAction: TextInputAction.done,
                                      onChanged: (_) => setState(() {}),
                                    ),
                                  ),
                                ],
                              ],
                            );
                          },
                          separatorBuilder: (context, index) {
                            return const Gap(Spacing.medium);
                          },
                        );
                      },
                    ),
                  ),
                ],
              ),
            );
          },
        ),
      ),
    );
  }
}
