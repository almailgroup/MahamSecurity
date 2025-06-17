import 'dart:io';
import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:image_picker/image_picker.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/data.dart';
import 'package:security_saas/src/localization/localization.dart';
import 'package:security_saas/src/presentation/components/common_circle_icon.dart';
import 'package:security_saas/src/presentation/components/components.dart';
import 'package:security_saas/src/presentation/presentation.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/edit_profile/logic/edit_profile_cubit.dart';
import 'package:security_saas/src/presentation/ui/profile/options/edit_profile/logic/edit_profile_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/edit_profile/widgets/widgets.dart';
import 'package:security_saas/src/utils/loading_dialog_handler.dart';
import 'package:security_saas/src/utils/log.dart';

class EditProfileView extends StatelessWidget {
  const EditProfileView({super.key});

  // void _onStatusChanged(BuildContext context, EditProfileState state) {
  //   if (state.status case ProgressStatusSuccess<UserData>(result: UserData userData)) {
  //     onPickPhotos(context);
  //     if (userData.isGenreAdded) {
  //       context.navigator.popUntil(ModalRoute.withName('/'));
  //     } else {
  //       context.navigator.pushNamedAndRemoveUntil('/user/preference/genre', ModalRoute.withName('/'));
  //     }
  //   }
  // }

  void _onStatusChanged(BuildContext context, EditProfileState state) {
    if (state.status case ProgressStatusSuccess<bool>()) {
      showSuccessMessage(context: context, content: context.localizations.profileImageUpdatedSuccessfully);
    }
  }

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create:
          (context) => EditProfileCubit(
            const EditProfileState(),
            userRepository: RepositoryProvider.of(context),
            loadingHandler: LoadingDialogHandler(context: context),
          ),
      child: BlocListener<EditProfileCubit, EditProfileState>(
        listenWhen: (previous, current) => previous.status != current.status,
        listener: _onStatusChanged,
        child: const _EditProfileView(),
      ),
    );
  }
}

class _EditProfileView extends StatefulWidget {
  const _EditProfileView();

  @override
  State<_EditProfileView> createState() => _EditProfileViewState();
}

class _EditProfileViewState extends State<_EditProfileView> {
  @override
  Widget build(BuildContext context) {
    final colorScheme = context.colorScheme;
    final textTheme = context.theme.textTheme;
    final userData = context.select<UserProfileBloc, UserData?>((value) => value.state.data);

    return Scaffold(
      appBar: CustomAppBar(title: AppLocalizations.of(context).userProfile),
      body: BlocBuilder<EditProfileCubit, EditProfileState>(
        builder: (context, state) {
          Log.debug('userData===>${userData?.toJson()}');
          return SingleChildScrollView(
            child: Padding(
              padding: PaddingValue.large.copyWith(bottom: context.bottomPadding),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.center,
                children: [
                  Center(
                    child: Stack(
                      children: [
                        // ClipOval(
                        //   child:
                        //       (state.selectedImage is String)
                        //           ? NetworkImageBuilder(
                        //             imageUrl: state.selectedImage,
                        //             height: 96,
                        //             width: 96,
                        //             fit: BoxFit.cover,
                        //             placeholderBuilder: (context) => const SizedBox.shrink(),
                        //           )
                        //           : ((state.selectedImage).isNotEmpty)
                        //           ? FutureBuilder<Uint8List>(
                        //             future: File(state.selectedImage).readAsBytes(),
                        //             builder: (context, snapshot) {
                        //               if (snapshot.connectionState == ConnectionState.waiting) {
                        //                 return const SizedBox(
                        //                   height: 96,
                        //                   width: 96,
                        //                   child: Center(child: CircularProgressIndicator()),
                        //                 );
                        //               }
                        //               if (snapshot.hasData && snapshot.data != null) {
                        //                 return Image.memory(snapshot.data!, fit: BoxFit.cover, height: 96, width: 96);
                        //               }
                        //               return const SizedBox.shrink();
                        //             },
                        //           )
                        //           : (userData?.profileImage?.isNotEmpty ?? false)
                        //           ? NetworkImageBuilder(
                        //             fit: BoxFit.cover,
                        //             height: 96,
                        //             width: 96,
                        //             imageUrl: userData?.profileImage,
                        //             placeholderBuilder: (context) => const SizedBox.shrink(),
                        //           )
                        //           : Container(
                        //             height: 96,
                        //             width: 96,
                        //             color: colorScheme.primary,
                        //             child: Center(
                        //               child: Text(
                        //                 (userData?.name ?? 'Dev patel').toDefaultProfile(),
                        //                 style: textTheme.headlineMedium?.copyWith(color: colorScheme.onPrimary),
                        //               ),
                        //             ),
                        //           ),
                        // ),
                        Container(
                          decoration: BoxDecoration(
                            shape: BoxShape.circle,
                            border: Border.all(color: colorScheme.onSecondaryContainer),
                          ),
                          child: ClipOval(
                            child:
                                (userData?.profileImage ?? '').isNotEmpty
                                    ? NetworkImageBuilder(
                                      imageUrl:
                                          '${AppEnvironment.fromDartEnvironment().apiBaseUrl}/uploads/${userData?.profileImage}',
                                      height: 96,
                                      width: 96,
                                      fit: BoxFit.cover,
                                      placeholderBuilder:
                                          (context) => const SizedBox(
                                            height: 96,
                                            width: 96,
                                            child: Center(child: CircularProgressIndicator()),
                                          ),
                                    )
                                    : state.selectedImage.isEmpty
                                    ? Container(
                                      height: 96,
                                      width: 96,
                                      color: colorScheme.primary,
                                      child: Center(
                                        child: Text(
                                          (userData?.name ?? 'Dev patel').toDefaultProfile(),
                                          style: textTheme.headlineMedium?.copyWith(color: colorScheme.onPrimary),
                                        ),
                                      ),
                                    )
                                    : FutureBuilder<Uint8List>(
                                      future: File(state.selectedImage).readAsBytes(),
                                      builder: (context, snapshot) {
                                        if (snapshot.connectionState == ConnectionState.waiting) {
                                          return const SizedBox(
                                            height: 96,
                                            width: 96,
                                            child: Center(child: CircularProgressIndicator()),
                                          );
                                        }
                                        if (snapshot.hasData && snapshot.data != null) {
                                          return Image.memory(snapshot.data!, fit: BoxFit.cover, height: 96, width: 96);
                                        }
                                        return const SizedBox.shrink();
                                      },
                                    ),
                          ),
                        ),
                        Positioned(
                          top: 58,
                          left: 58,
                          child: InkWell(
                            onTap: () {
                              onPickPhotos(
                                context,
                                onTapCamera: () {
                                  Navigator.of(context).pop();
                                  cameraPermission(context, () async {
                                    await context.read<EditProfileCubit>().onPickImageRequested(
                                      ImageSource.camera,
                                      // context,
                                      userData?.profileImage ?? '',
                                      () {
                                        if (context.mounted) {
                                          showSuccessMessage(
                                            context: context,
                                            content: context.localizations.profileImageUpdatedSuccessfully,
                                          );
                                        }
                                      },
                                    );
                                  });
                                },
                                onTapGallery: () {
                                  Navigator.of(context).pop();
                                  storagePermission(context, () async {
                                    await context.read<EditProfileCubit>().onPickImageRequested(
                                      ImageSource.gallery,
                                      // context,
                                      userData?.profileImage ?? '',
                                      () {
                                        if (context.mounted) {
                                          showSuccessMessage(
                                            context: context,
                                            content: context.localizations.profileImageUpdatedSuccessfully,
                                          );
                                        }
                                      },
                                    );
                                  });
                                },
                              );
                            },
                            child: Container(
                              decoration: BoxDecoration(
                                color: Colors.transparent,
                                borderRadius: ShapeBorderRadius.large,
                                border: Border.all(color: colorScheme.surface, width: 2),
                              ),
                              child: CommonCircularIcon(
                                dimension: 36,
                                foregroundColor: colorScheme.primary,
                                backgroundColor: colorScheme.onPrimary,
                                icon: SvgIcons.icnCamera,
                              ),
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                  const Gap(Spacing.medium),
                  Text(userData?.name ?? '', style: context.textTheme.headlineMedium),
                  Text(userData?.email ?? ''),
                  const Gap(Spacing.large),
                  const UserDetailsView(),
                  // const EditProfileFrom(),
                ],
              ),
            ),
          );
        },
      ),
      // bottomNavigationBar: BottomButtonView(
      //   child: ElevatedButton(
      //     onPressed: () => context.pop(),
      //     style: ElevatedButtonPrimaryStyle(context),
      //     child: Text(AppLocalizations.of(context).saveChanges),
      //   ),
      // ),
    );
  }
}
