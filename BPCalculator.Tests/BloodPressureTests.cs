using BPCalculator;
using Microsoft.VisualStudio.TestTools.UnitTesting;

namespace BPCalculator.Tests
{
    // Unit tests for BloodPressure.cs only.
    [TestClass]
    public class BloodPressureTests
    {
        // Build a reading and ask the class which category it falls into.
        private static BPCategory Categorise(int systolic, int diastolic)
        {
            var reading = new BloodPressure { Systolic = systolic, Diastolic = diastolic };
            return reading.Category;
        }

        [TestMethod]
        public void Systolic_StoresTheValueThatWasSet()
        {
            var reading = new BloodPressure { Systolic = 118 };
            Assert.AreEqual(118, reading.Systolic);
        }

        [TestMethod]
        public void Diastolic_StoresTheValueThatWasSet()
        {
            var reading = new BloodPressure { Diastolic = 76 };
            Assert.AreEqual(76, reading.Diastolic);
        }

        [TestMethod]
        public void Category_WhenSystolicBelow90_IsLowEvenIfDiastolicIsHigh()
        {
            // Low beats everything else, because the code checks it first.
            Assert.AreEqual(BPCategory.Low, Categorise(89, 95));
        }

        [TestMethod]
        public void Category_WhenDiastolicBelow60_IsLowEvenIfSystolicIsHigh()
        {
            Assert.AreEqual(BPCategory.Low, Categorise(145, 59));
        }

        [TestMethod]
        public void Category_At90Over60_IsNotLow()
        {
            // 90 and 60 are the edges: below them is Low, at them is Ideal.
            Assert.AreEqual(BPCategory.Ideal, Categorise(90, 60));
        }

        [TestMethod]
        public void Category_IdealReading_IsIdeal()
        {
            Assert.AreEqual(BPCategory.Ideal, Categorise(115, 75));
        }

        [TestMethod]
        public void Category_At120Over80_IsStillIdeal()
        {
            // The code uses ">" here, so 120 and 80 are Ideal, not Pre-High.
            Assert.AreEqual(BPCategory.Ideal, Categorise(120, 80));
        }

        [TestMethod]
        public void Category_SystolicJustAbove120_IsPreHigh()
        {
            Assert.AreEqual(BPCategory.PreHigh, Categorise(121, 75));
        }

        [TestMethod]
        public void Category_DiastolicJustAbove80_IsPreHigh()
        {
            Assert.AreEqual(BPCategory.PreHigh, Categorise(115, 81));
        }

        [TestMethod]
        public void Category_SystolicAt140_IsHigh()
        {
            // The code uses ">=" here, so 140 counts as High.
            Assert.AreEqual(BPCategory.High, Categorise(140, 75));
        }

        [TestMethod]
        public void Category_DiastolicAt90_IsHigh()
        {
            Assert.AreEqual(BPCategory.High, Categorise(115, 90));
        }

        [TestMethod]
        public void Category_WhensystolicIsHigherGrade_UsesSystolic()
        {
            // 150 is High and 85 is Pre-High: the worse of the two wins.
            Assert.AreEqual(BPCategory.High, Categorise(150, 85));
        }

        [TestMethod]
        public void Category_WhenDiastolicIsHigherGrade_UsesDiastolic()
        {
            // 110 is Ideal and 85 is Pre-High: the worse of the two wins.
            Assert.AreEqual(BPCategory.PreHigh, Categorise(110, 85));
        }

        [TestMethod]
        [DataRow(85, 55, BPCategory.Low)]
        [DataRow(110, 70, BPCategory.Ideal)]
        [DataRow(125, 70, BPCategory.PreHigh)]
        [DataRow(110, 82, BPCategory.PreHigh)]
        [DataRow(145, 75, BPCategory.High)]
        [DataRow(115, 95, BPCategory.High)]
        [DataRow(180, 100, BPCategory.High)]
        public void Category_ForKnownReadings_ReturnsTheExpectedCategory(
            int systolic, int diastolic, BPCategory expected)
        {
            Assert.AreEqual(expected, Categorise(systolic, diastolic));
        }

        [TestMethod]
        [DataRow(120, 80, 93.3)]
        [DataRow(100, 60, 73.3)]
        [DataRow(140, 90, 106.7)]
        [DataRow(190, 100, 130.0)]
        public void MeanArterialPressure_ForKnownReadings_ReturnsTheExpectedValue(
            int systolic, int diastolic, double expected)
        {
            // (systolic + 2 x diastolic) / 3, rounded to one decimal place.
            var reading = new BloodPressure { Systolic = systolic, Diastolic = diastolic };
            Assert.AreEqual(expected, reading.MeanArterialPressure);
        }

        [TestMethod]
        public void MeanArterialPressure_WhenNoReadingIsEntered_IsZero()
        {
            // A new BloodPressure has no values, so there is nothing to report.
            Assert.AreEqual(0.0, new BloodPressure().MeanArterialPressure);
        }

        [TestMethod]
        public void Category_ThroughoutTheAllowedRange_AlwaysReturnsACategory()
        {
            for (int sys = BloodPressure.SystolicMin; sys <= BloodPressure.SystolicMax; sys += 10)
            {
                for (int dia = BloodPressure.DiastolicMin; dia <= BloodPressure.DiastolicMax; dia += 5)
                {
                    var actual = Categorise(sys, dia);
                    Assert.IsTrue(System.Enum.IsDefined(typeof(BPCategory), actual),
                        $"No category worked out for {sys}/{dia}");
                }
            }
        }
    }
}
