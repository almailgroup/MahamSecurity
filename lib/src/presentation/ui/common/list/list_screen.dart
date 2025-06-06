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

  const CommonListArgs({
    this.data,
    this.title,
    this.selectedItem,
    this.isMultiSelect = false,
    this.multipleSelectedItems,
  });

  Map<String, dynamic> toMap() {
    return {
      'data': data,
      'title': title,
      'selectedItem': selectedItem,
      'isMultiSelect': isMultiSelect,
      'multipleSelectedItems': multipleSelectedItems,
    };
  }

  factory CommonListArgs.fromMap(Map<String, dynamic> map) {
    return CommonListArgs(
      data: (map['data'] as List<dynamic>?)?.cast<String>(),
      title: map['title'] as String?,
      selectedItem: map['selectedItem'] as String?,
      isMultiSelect: map['isMultiSelect'] as bool? ?? false,
      multipleSelectedItems: (map['multipleSelectedItems'] as List<dynamic>?)?.cast<String>(),
    );
  }
}

class CommonListScreen extends StatelessWidget {
  final CommonListArgs? args;

  const CommonListScreen({super.key, this.args});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create:
          (_) =>
              CommonListBloc()..add(InitializeList(args?.data ?? [], args?.selectedItem, args?.multipleSelectedItems)),
      child: _CommonListView(title: args?.title ?? '', isMultiSelect: args?.isMultiSelect ?? false),
    );
  }
}

class _CommonListView extends StatefulWidget {
  final String? title;
  final bool isMultiSelect;

  const _CommonListView({required this.title, required this.isMultiSelect});

  @override
  State<_CommonListView> createState() => _CommonListViewState();
}

class _CommonListViewState extends State<_CommonListView> {
  late final TextEditingController _searchController;

  @override
  void initState() {
    _searchController = TextEditingController();
    super.initState();
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final localizations = context.localizations;

    return Scaffold(
      appBar: CustomAppBar(title: (widget.title ?? '').isNullOrEmpty ? localizations.list : widget.title),
      bottomNavigationBar: BlocBuilder<CommonListBloc, CommonListState>(
        builder: (context, state) {
          final selectedValue =
              widget.isMultiSelect
                  ? (state.multipleSelectedItems.isNotEmpty ? state.multipleSelectedItems : null)
                  : state.selectedItem;

          return state.filteredItems.isNotEmpty
              ? BottomButtonView(
                child: ElevatedButton(
                  style: ElevatedButtonPrimaryStyle(context),
                  onPressed:
                      selectedValue != null
                          ? () {
                            if (widget.isMultiSelect) {
                              final selected = List<String>.from(state.multipleSelectedItems);
                              final sortedSelected = state.allItems.where(selected.contains).toList();
                              context.pop(sortedSelected);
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
        child: BlocBuilder<CommonListBloc, CommonListState>(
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
                            final selected =
                                widget.isMultiSelect
                                    ? state.multipleSelectedItems.contains(item)
                                    : state.selectedItem == item;

                            return Container(
                              decoration: BoxDecoration(
                                borderRadius: BorderRadius.circular(Spacing.small),
                                border: Border.all(
                                  color: selected ? context.colorScheme.primary : context.colorScheme.surfaceContainerHigh,
                                ),
                              ),
                              child: ListTile(
                                minTileHeight: 50,
                                horizontalTitleGap: 0,
                                // shape: Border.all(color: context.colorScheme.surfaceContainerHigh),
                                contentPadding: EdgeInsets.zero,
                                title: Text(item),
                                leading: Checkbox(
                                  value: selected,
                                  onChanged:
                                      (_) => context.read<CommonListBloc>().add(
                                        SelectItem(item, isMultiSelect: widget.isMultiSelect),
                                      ),
                                ),
                                onTap:
                                    () => context.read<CommonListBloc>().add(
                                      SelectItem(item, isMultiSelect: widget.isMultiSelect),
                                    ),
                              ),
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
