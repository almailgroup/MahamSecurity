import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/core/logic/pagination_list.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/create_guard_type/logic/create_guard_type_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/create_guard_type/logic/create_guard_type_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/create_guard_type/logic/create_guard_type_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/create_guard_type/widget/widget.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';

class CreateGuardTypeView extends StatelessWidget {
  const CreateGuardTypeView({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create:
          (context) => CreateGuardTypeBloc(
            const CreateGuardTypeState(),
            companyRepository: RepositoryProvider.of(context),
            loadingHandler: LoadingDialogHandler(context: context),
          ),
      child: const _CreateGuardTypeListView(),
    );
  }
}

class _CreateGuardTypeListView extends StatefulWidget {
  const _CreateGuardTypeListView();

  @override
  State<_CreateGuardTypeListView> createState() => _CreateGuardTypeListViewState();
}

class _CreateGuardTypeListViewState extends State<_CreateGuardTypeListView> {
  @override
  Widget build(BuildContext context) {
    final list = context.select<CreateGuardTypeBloc, List<GuardType>>((value) => value.state.data);
    final mediaQueryPadding = context.mediaQueryPadding;
    final state = context.read<CreateGuardTypeBloc>().state;
    final l10n = context.localizations;
    final ThemeData(:colorScheme) = context.theme;
    final ThemeData(:textTheme) = context.theme;

    return Scaffold(
      appBar: CustomAppBar(title: l10n.createGuardType),
      body:
          (list.isEmpty || state.loading)
              ? EmptyStateView<CreateGuardTypeBloc>(
                loadingWidget: ListView.builder(
                  itemCount: 10,
                  physics: const NeverScrollableScrollPhysics(),
                  shrinkWrap: true,
                  itemBuilder: (_, __) => const GuardTypeShimmer(),
                ),
                onRetry: () => context.read<CreateGuardTypeBloc>().fetchListData(1),
                placeholder: SafeArea(
                  minimum: const EdgeInsets.all(Spacing.xLarge),
                  child: EmptyDataView(
                    title: l10n.noGuardTypeYet,
                    description: l10n.addGuardTypeUsingTheBottomRightButton,
                  ),
                ),
              )
              : SafeArea(
                top: false,
                child: Scrollbar(
                  child: RefreshIndicator(
                    displacement: mediaQueryPadding.top + Spacing.small,
                    onRefresh: () {
                      context.read<CreateGuardTypeBloc>().add(const RefreshPaginationList());
                      return Future.value();
                    },
                    child: LoadMoreListener(
                      onScrollToEnd: () => context.read<CreateGuardTypeBloc>().add(const LoadMorePaginationList()),
                      child: Builder(
                        builder: (context) {
                          return CustomScrollView(
                            slivers: [
                              const SliverGap(Spacing.large),
                              Builder(
                                builder: (context) {
                                  final loading = state.loading;

                                  return SliverVisibility(
                                    visible: loading,
                                    sliver: SliverMainAxisGroup(
                                      slivers: <Widget>[
                                        if (list.isNotEmpty) const SliverGap(Spacing.normal),
                                        SliverGuardTypeList(
                                          itemCount: 10,
                                          itemBuilder: (context, index) => const GuardTypeShimmer(),
                                        ),
                                      ],
                                    ),
                                  );
                                },
                              ),
                              SliverGuardTypeList(
                                itemCount: list.length,
                                itemBuilder: (context, index) {
                                  return GuardTypeView(
                                    textTheme: textTheme,
                                    l10n: l10n,
                                    colorScheme: colorScheme,
                                    isActiveBool: list[index].isActive == ActiveStatus.active.value,
                                    data: list[index],
                                    onTapEdit:
                                        () => context.read<CreateGuardTypeBloc>().createOrUpdateGuardTypeDialog(
                                          context: context,
                                          existingType: list[index],
                                          index: index,
                                        ),
                                    onTapDelete: () {

                                      context.pop();
                                      context.read<CreateGuardTypeBloc>().add(
                                        DeleteGuardTypeList(list[index].id ?? ''),
                                      );
                                      // onDeleteSite(
                                      //   l10n: l10n,
                                      //   context: context,
                                      //   onTap: () {
                                      //     context.pop();
                                      //     context.read<CreateGuardTypeBloc>().add(
                                      //       DeleteGuardTypeList(list[index].id ?? ''),
                                      //     );
                                      //   },
                                      // );
                                    },
                                    onTapActiveInactive: (newValue) {
                                      onActiveInActiveGuardType(
                                        l10n: l10n,
                                        context: context,
                                        onTap: () {
                                          context.pop();
                                          context.read<CreateGuardTypeBloc>().add(
                                            ActiveDeActiveGuardTypeList(list[index].id ?? '', index),
                                          );
                                        },
                                        isActive: list[index].isActive == 1 ? true : false,
                                      );
                                    },
                                  );
                                },
                              ),
                            ],
                          );
                        },
                      ),
                    ),
                  ),
                ),
              ),

      floatingActionButton: CommonFloatingButton(
        onPressed: () async {
          var isRefresh = await context.read<CreateGuardTypeBloc>().createOrUpdateGuardTypeDialog(context: context);
          if (isRefresh && context.mounted) {
            context.read<CreateGuardTypeBloc>().add(const RefreshPaginationList());
          }
        },
      ),
    );
  }
}
