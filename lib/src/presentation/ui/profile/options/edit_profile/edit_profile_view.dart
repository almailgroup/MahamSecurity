import 'dart:io';
import 'package:common_extensions/common_extensions.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_bloc/flutter_bloc.dart';
import 'package:gap/gap.dart';
import 'package:go_router/go_router.dart';
import 'package:image_picker/image_picker.dart';
import 'package:security_saas/src/localization/generated/l10n.dart';
import 'package:security_saas/src/presentation/components/appbar.dart';
import 'package:security_saas/src/presentation/components/bottom_button_view.dart';
import 'package:security_saas/src/presentation/components/common_circle_icon.dart';
import 'package:security_saas/src/presentation/resources/resources.dart';
import 'package:security_saas/src/presentation/ui/profile/options/edit_profile/logic/edit_profile_bloc.dart';
import 'package:security_saas/src/presentation/ui/profile/options/edit_profile/logic/edit_profile_state.dart';
import 'package:security_saas/src/presentation/ui/profile/options/edit_profile/widgets/widgets.dart';
import 'logic/edit_profile_event.dart';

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

  @override
  Widget build(BuildContext context) {
    return BlocProvider(
      create: (context) => EditProfileBloc(const EditProfileState()),
      child: const _EditProfileView(),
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
    return Scaffold(
      bottomNavigationBar: BottomButtonView(
        child: ElevatedButton(
          onPressed: () {
            context.pop();
          },
          style: ElevatedButtonPrimaryStyle(context),
          child: Text(AppLocalizations.of(context).saveChanges),
        ),
      ),
      appBar: CustomAppBar(title: AppLocalizations.of(context).editProfile),
      body: BlocBuilder<EditProfileBloc, EditProfileState>(
        builder: (context, state) {
          return SingleChildScrollView(
            child: Padding(
              padding: PaddingValue.large.copyWith(bottom: context.bottomPadding),
              child: Column(
                children: [
                  Center(
                    child: Stack(
                      children: [
                        ClipOval(
                          child:
                              state.selectedImage.isEmpty
                                  ? Container(
                                    height: 96,
                                    width: 96,
                                    color: colorScheme.primary,
                                    child: Center(
                                      child: Text(
                                        'DS',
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
                        Positioned(
                          top: 58,
                          left: 58,
                          child: InkWell(
                            onTap: () {
                              onPickPhotos(
                                context,
                                onTapCamera: () {
                                  Navigator.of(context).pop();
                                  cameraPermission(
                                    context,
                                    () => context.read<EditProfileBloc>().add(PickImageRequested(ImageSource.camera)),
                                  );
                                },
                                onTapGallery: () {
                                  Navigator.of(context).pop();
                                  storagePermission(
                                    context,
                                    () => context.read<EditProfileBloc>().add(PickImageRequested(ImageSource.gallery)),
                                  );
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
                  const Gap(Spacing.large),
                  const EditProfileFrom(),
                ],
              ),
            ),
          );
        },
      ),
    );
  }
}
