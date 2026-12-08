package solutions.maham.di

import dagger.Module
import dagger.Provides
import dagger.hilt.InstallIn
import dagger.hilt.components.SingletonComponent
import javax.inject.Singleton
import solutions.maham.core.instruction.InstructionChanges
import solutions.maham.core.network.ApiClient
import solutions.maham.core.repository.CompanyScheduleRepository
import solutions.maham.core.repository.DefaultCompanyScheduleRepository
import solutions.maham.core.repository.DefaultInstructionRepository
import solutions.maham.core.repository.DefaultShiftingRepository
import solutions.maham.core.repository.InstructionRepository
import solutions.maham.core.repository.ShiftingRepository
import solutions.maham.core.scheduling.ScheduleChanges
import solutions.maham.core.shifting.ShiftingChanges

/** What the shift, instruction, schedule and availability screens draw from. */
@Module
@InstallIn(SingletonComponent::class)
object PlanningDataModule {

    @Provides
    @Singleton
    fun shiftingRepository(client: ApiClient): ShiftingRepository = DefaultShiftingRepository(client)

    @Provides
    @Singleton
    fun shiftingChanges(): ShiftingChanges = ShiftingChanges()

    @Provides
    @Singleton
    fun instructionRepository(client: ApiClient): InstructionRepository = DefaultInstructionRepository(client)

    @Provides
    @Singleton
    fun instructionChanges(): InstructionChanges = InstructionChanges()

    @Provides
    @Singleton
    fun companyScheduleRepository(client: ApiClient): CompanyScheduleRepository = DefaultCompanyScheduleRepository(client)

    @Provides
    @Singleton
    fun scheduleChanges(): ScheduleChanges = ScheduleChanges()
}
