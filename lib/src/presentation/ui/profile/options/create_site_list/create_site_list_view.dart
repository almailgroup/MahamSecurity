import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:lottie/lottie.dart';
import 'package:security_saas/src/app/routes/routes.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/data/model/site_list_model.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/create_site_list/add_site/widgets/widgets.dart';
import 'package:security_saas/src/presentation/ui/profile/options/create_site_list/logic/create_site_list_event.dart';
import 'package:security_saas/src/presentation/ui/profile/options/create_site_list/logic/create_site_list_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/create_site_list/widgets/widgets.dart';
import 'package:security_saas/src/utils/enum.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';
import '../../../../logic/user_profile/user_profile_bloc.dart';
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
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);
    final rolePermissionList = context.select<UserProfileBloc, List<String>>((value) => value.state.rolePermissionList);
    UserType? userType = UserType.values.firstWhereOrNull((element) => element.value == userData?.userType);

    final localizations = context.localizations;
    return Scaffold(
      appBar: CustomAppBar(title: localizations.siteList),
      body:
          {UserType.supervisor}.contains(userType) && !(rolePermissionList.contains(RolePermissionEnum.siteList.key))
              ? const SizedBox.shrink()
              : (list.isEmpty || state.loading)
              ? SafeArea(
                child: EmptyStateView<CreateSiteListBloc>(
                  onRetry: () => context.read<CreateSiteListBloc>().add(const FetchPaginationList()),
                  loadingWidget: ListView.separated(
                    padding: PaddingValue.large,
                    itemCount: 20,
                    physics: const NeverScrollableScrollPhysics(),
                    shrinkWrap: true,
                    itemBuilder: (_, __) => const SiteItemShimmer(),
                    separatorBuilder: (context, index) => const Gap(Spacing.large),
                  ),
                  placeholder: SafeArea(
                    minimum: const EdgeInsets.all(Spacing.xLarge),
                    child: EmptyDataView(
                      icon: LottieBuilder.asset(LottieFiles.emptyView, height: 200, fit: BoxFit.cover),
                      title: localizations.noSiteYet,
                      description: localizations.addSiteUsingTheBottomRightButton,
                    ),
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
                              // Builder(
                              //   builder: (context) {
                              //     final loading = state.loading;
                              //     return SliverVisibility(
                              //       visible: loading,
                              //       sliver: SliverMainAxisGroup(
                              //         slivers: <Widget>[
                              //           if (list.isNotEmpty) const SliverGap(Spacing.normal),
                              //           SliverSiteList(
                              //             itemCount: 10,
                              //             itemBuilder: (context, index) => const SiteItemShimmer(),
                              //           ),
                              //         ],
                              //       ),
                              //     );
                              //   },
                              // ),
                              SliverSiteList(
                                itemCount: list.length,
                                itemBuilder: (context, index) {
                                  return SiteItemView(
                                    data: list[index],
                                    showDeleteButton:
                                        {UserType.supervisor}.contains(userType)
                                            ? (rolePermissionList.contains(RolePermissionEnum.siteDelete.key))
                                            : true,
                                    showEditButton:
                                        {UserType.supervisor}.contains(userType)
                                            ? (rolePermissionList.contains(RolePermissionEnum.siteUpdate.key))
                                            : true,
                                    onTapEdit:
                                        () => context
                                            .push(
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
                                              ),
                                            )
                                            .then((value) {
                                              if (value == true && context.mounted) {
                                                context.read<CreateSiteListBloc>().add(const RefreshPaginationList());
                                              }
                                            }),
                                    onTapDelete: () {
                                      onDeleteSite(
                                        context,
                                        onTap: () {
                                          context.pop();
                                          context.read<CreateSiteListBloc>().add(
                                            DeleteSiteList(list[index].id, () {
                                              showSuccessMessage(
                                                context: context,
                                                content: localizations.siteDeletedSuccessfully,
                                              );
                                            }),
                                          );
                                        },
                                      );
                                    },
                                    onTapActiveInactive: () {
                                      onActiveInActiveSite(
                                        context,
                                        onTap: () {
                                          context.pop();
                                          context.read<CreateSiteListBloc>().add(
                                            ActiveDeActiveSiteList(list[index].id, index),
                                          );
                                        },
                                        isActive: list[index].isActive == ActiveStatus.active.value,
                                      );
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
      floatingActionButton:
          {UserType.supervisor}.contains(userType) && !(rolePermissionList.contains(RolePermissionEnum.siteAdd.key))
              ? const SizedBox.shrink()
              : CommonFloatingButton(
                onPressed:
                    () => context
                        .push('${context.currentPath}/add-site', extra: AddSiteArgs(moduleType: AddSiteType.add.value))
                        .then((value) {
                          if (value == true && context.mounted) {
                            context.read<CreateSiteListBloc>().add(const RefreshPaginationList());
                          }
                        }),
              ),
    );
  }
}
