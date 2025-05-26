import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/site_list_model.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/create_site_list/add_site/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/options/create_site_list/logic/create_site_list_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/create_site_list/widgets/widgets.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';
import 'logic/create_site_list_bloc.dart';

class CreateSiteListView extends StatelessWidget {
  const CreateSiteListView({super.key});

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create:
          (context) => CreateSiteListBloc(
            const CreateSiteListState(),
            companyRepository: RepositoryProvider.of(context),
            loadingHandler: LoadingDialogHandler(context: context),
          ),
      child: const _CreateSiteListView(),
    );
  }
}

class _CreateSiteListView extends StatefulWidget {
  const _CreateSiteListView();

  @override
  State<_CreateSiteListView> createState() => __CreateSiteListViewState();
}

class __CreateSiteListViewState extends State<_CreateSiteListView> {
  @override
  Widget build(BuildContext context) {
    final list = context.select<CreateSiteListBloc, List<SiteData>>((value) => value.state.data);
    final mediaQueryPadding = context.mediaQueryPadding;
    final state = context.read<CreateSiteListBloc>().state;
    return Scaffold(
      appBar: CustomAppBar(
        title: 'Create Site List',
        action: [
          IconButton(
            onPressed:
                () => context.push(
                  '${context.currentPath}/add-site',
                  extra: AddSiteArgs(moduleType: AddSiteType.add.value),
                ),
            icon: const SvgImageFromAsset(SvgIcons.icnAddCircle),
          ),
          const Gap(Spacing.small),
        ],
      ),
      body:
          (list.isEmpty || state.loading)
              ? EmptyStateView<CreateSiteListBloc>(
                onRetry: () => context.read<CreateSiteListBloc>().fetchListData(1),
                placeholder: const SafeArea(
                  minimum: EdgeInsets.all(Spacing.xLarge),
                  child: EmptyDataView(
                    // icon: LottieBuilder.asset(LottieFiles.notifications, height: 200, fit: BoxFit.cover),
                    title: 'No site yet.',
                    description: 'Add site using the top right button',
                  ),
                ),
              )
              : SafeArea(
                top: false,
                child: Scrollbar(
                  child: RefreshIndicator(
                    displacement: mediaQueryPadding.top + Spacing.small,
                    onRefresh: () {
                      context.read<CreateSiteListBloc>().add(const RefreshPaginationList());
                      return Future.value();
                    },
                    child: LoadMoreListener(
                      onScrollToEnd: () => context.read<CreateSiteListBloc>().add(const LoadMorePaginationList()),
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
                                        SliverSiteList(
                                          itemCount: 10,
                                          itemBuilder: (context, index) => const SiteItemShimmer(),
                                        ),
                                      ],
                                    ),
                                  );
                                },
                              ),
                              SliverSiteList(
                                itemCount: list.length,
                                itemBuilder: (context, index) {
                                  final result = splitPhoneNumber(list[index].mobile ?? '');

                                  return SiteItemView(
                                    data: list[index],
                                    onTapEdit: () {
                                      onEditMarkOrNote(
                                        context,
                                        onTap: () {
                                          context.pop();
                                          context.push(
                                            '${context.currentPath}/add-site',
                                            extra: AddSiteArgs(
                                              siteId: list[index].id,
                                              moduleType: AddSiteType.edit.value,
                                              mobile: list[index].mobile,
                                              name: list[index].name,
                                              address: list[index].address?.fullAddress,
                                              email: list[index].email,
                                              zipcode: list[index].address?.zipCode,
                                              countryId: list[index].address?.country,
                                              city: list[index].address?.city,
                                              state: list[index].address?.state,
                                              street: list[index].address?.street,
                                              country: list[index].address?.country,
                                              password: 'Test@123',
                                              mobileCode: result['countryCode'],
                                            ),
                                          );
                                        },
                                      );
                                    },
                                    onTapDelete: () {
                                      onDeleteMarkOrNote(
                                        context,
                                        onTap: () {
                                          context.pop();
                                          context.read<CreateSiteListBloc>().onDeleteSites(siteId: list[index].id).then(
                                            (value) {
                                              if (context.mounted) {
                                                context.read<CreateSiteListBloc>().add(const RefreshPaginationList());
                                              }
                                            },
                                          );
                                        },
                                      );
                                    },
                                    onTapActiveInactive: () {
                                      context
                                          .read<CreateSiteListBloc>()
                                          .activeInactiveSite(siteId: list[index].id)
                                          .then((value) {
                                            if (context.mounted) {
                                              context.read<CreateSiteListBloc>().add(const RefreshPaginationList());
                                            }
                                          });
                                    },
                                  );
                                },
                              ),

                              /// Pagination loader
                              Builder(
                                builder: (context) {
                                  final loading = context.select<CreateSiteListBloc, bool>(
                                    (value) => value.state.loading,
                                  );
                                  final reachAtEnd = context.select<CreateSiteListBloc, bool>(
                                    (value) => value.state.reachAtEnd,
                                  );

                                  final showLoaderMore = loading && !reachAtEnd && list.isNotEmpty;

                                  return SliverVisibility(
                                    visible: showLoaderMore,
                                    sliver: const SliverMainAxisGroup(
                                      slivers: [
                                        SliverPadding(
                                          padding: EdgeInsetsDirectional.symmetric(vertical: Spacing.xSmall),
                                          sliver: SliverToBoxAdapter(child: LoadingIndicator()),
                                        ),
                                      ],
                                    ),
                                  );
                                },
                              ),
                              SliverGap(mediaQueryPadding.bottom + Spacing.normal),
                            ],
                          );
                        },
                      ),
                    ),
                  ),
                ),
              ),
    );
  }
}
